import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import express, { type Response } from 'express';
import {
  applyPatch,
  emptyLecture,
  MAX_ROOM_FILE_BYTES,
  normalizePin,
  normalizeRoomCode,
  isReservedRoomCode,
  isStudentLimit,
  MAX_ROOM_ALIASES,
  parsePatch,
  validPin,
  validReaderId,
  validRoomCode,
  type RoomAccess,
  type RoomAlias,
  type RoomEndResponse,
  type RoomPublishResponse,
  type RoomReaders,
  type RoomSnapshot,
  type StudentLimit,
} from '../src/rooms/protocol.ts';
import { createRateLimiter } from './rateLimit.ts';

interface Client {
  code: string;
  /** The page's reader ID, or a one-off ID when it sent none, so it still counts once */
  reader: string;
}

/** Different students remembered per room; past this, `joined` stops growing (rooms hold 200 at once) */
const MAX_SEEN_READERS = 2000;

interface Room {
  token: string;
  pinSalt: string;
  pinHash: Buffer;
  snapshot: RoomSnapshot;
  touchedAt: number;
  publishedAt: number;
  /** Each connected student page: the code it joined with (the room's own code or an alias) and its reader ID */
  clients: Map<Response, Client>;
  /** The most students connected at once since the room was created (kept through End and Rejoin) */
  peakReaders: number;
  /** Reader IDs that have joined since the room was created, to count different students */
  seenReaders: Set<string>;
  /** Extra student codes for this room and what each one allows */
  aliases: Map<string, StudentLimit>;
  /** Set while a teacher page that said it was closing has a few seconds to come back */
  leaveTimer?: ReturnType<typeof setTimeout>;
  /** How many times a teacher page has said it was closing */
  leaves: number;
}

const hashPin = (pin: string, salt: string) => scryptSync(pin, salt, 32);

/** One Server-Sent Events block. Exported for tests; the wire format must not change. */
export const formatEvent = (event: string, value: unknown) => `event: ${event}\ndata: ${JSON.stringify(value)}\n\n`;

/** The parts of a response `writeEvent` touches, so tests can pass a fake reader. */
export type EventWriter = Pick<Response, 'destroyed' | 'writableLength' | 'write' | 'end'>;

/** Writes a preformatted event to one reader. The checks run per reader, never per broadcast. */
export function writeEvent(res: EventWriter, frame: string) {
  if (res.destroyed) return;
  // Disconnect slow readers instead of retaining unbounded caption buffers.
  if (res.writableLength > MAX_ROOM_FILE_BYTES * 2) {
    res.end();
    return;
  }
  res.write(frame);
}

// Live transport only. A restart discards rooms; local JSON exports are the durable copy.
// Run one server instance until a shared room store/pub-sub is introduced.
// Join and create limits are per IP, and a whole school usually shares one public IP, so they
// are sized for every class at a bell. Joins are also keyed by room, so one busy class (or its
// reconnects) cannot lock students out of another room.
export function createRoomRouter({
  now = Date.now,
  maxRooms = 100,
  joinsPerMinute = 600,
  createsPerMinute = 100,
  leaveGraceMs = 5000,
} = {}) {
  const router = express.Router();
  const rooms = new Map<string, Room>();
  // Alias code → the room's own code. Aliases share one namespace with room codes.
  const aliasOf = new Map<string, string>();
  /** The room a student code opens, the room's own code, and what that code allows */
  const resolve = (raw: string) => {
    const code = normalizeRoomCode(raw);
    const own = rooms.get(code);
    if (own) return { room: own, roomCode: code, limit: 'full' as StudentLimit };
    const roomCode = aliasOf.get(code);
    const room = roomCode ? rooms.get(roomCode) : undefined;
    const limit = room?.aliases.get(code);
    return room && roomCode && limit ? { room, roomCode, limit } : null;
  };
  /** Different students connected now: one student's reconnect or second tab counts once */
  const connectedReaders = (room: Room) => new Set([...room.clients.values()].map((client) => client.reader)).size;
  /** Who is connected, for the teacher. Counts only: students have no names or accounts. */
  const readersOf = (room: Room, roomCode: string): RoomReaders => {
    const perLink = new Map<string, Set<string>>([[roomCode, new Set()]]);
    for (const alias of room.aliases.keys()) perLink.set(alias, new Set());
    for (const { code, reader } of room.clients.values()) perLink.get(code)?.add(reader);
    return {
      now: connectedReaders(room),
      peak: room.peakReaders,
      joined: room.seenReaders.size,
      byLink: Object.fromEntries([...perLink].map(([code, readers]) => [code, readers.size])),
    };
  };
  const aliasList = (room: Room): RoomAlias[] => [...room.aliases].map(([code, limit]) => ({ code, limit }));
  const creates = createRateLimiter(createsPerMinute, 60_000, now);
  const rejoins = createRateLimiter(20, 60_000, now);
  const joins = createRateLimiter(joinsPerMinute, 60_000, now);
  const publishes = createRateLimiter(600, 60_000, now);
  const send = (res: Response, event: string, value: unknown) => writeEvent(res, formatEvent(event, value));
  // Serialize once per broadcast, not once per student: full snapshots can be hundreds of KB,
  // and stringifying them per reader blocks the event loop for every room on this process.
  const broadcast = (room: Room, event: string, value: unknown) => {
    if (room.clients.size === 0) return;
    const frame = formatEvent(event, value);
    for (const client of room.clients.keys()) writeEvent(client, frame);
  };
  const isExpired = (room: Room) => now() - room.touchedAt > (room.snapshot.ended ? 60 * 60_000 : 8 * 60 * 60_000);
  // One log line per minute while rooms exist, so Cloud Run logs show how close the single
  // instance is to its connection limit (every student stream is one in-flight request).
  let lastStatsAt = now();
  let peakStudents = 0;
  const logStats = () => {
    let students = 0,
      live = 0;
    for (const room of rooms.values()) {
      students += room.clients.size;
      if (room.snapshot.teacherOnline) live++;
    }
    peakStudents = Math.max(peakStudents, students);
    if (now() - lastStatsAt < 60_000) return;
    if (rooms.size > 0) console.log('[rooms]', JSON.stringify({ rooms: rooms.size, live, students, peakStudents }));
    lastStatsAt = now();
    peakStudents = students;
  };
  const cancelLeave = (room: Room) => {
    clearTimeout(room.leaveTimer);
    room.leaveTimer = undefined;
  };
  const markTeacherOffline = (room: Room) => {
    cancelLeave(room);
    if (!room.snapshot.teacherOnline) return;
    room.snapshot = {
      ...room.snapshot,
      teacherOnline: false,
      isListening: false,
      interim: '',
      liveTranslations: {},
      revision: room.snapshot.revision + 1,
    };
    broadcast(room, 'snapshot', room.snapshot);
  };
  const sweep = () => {
    for (const [code, room] of rooms) {
      if (isExpired(room)) {
        for (const client of room.clients.keys()) {
          send(client, 'expired', {});
          client.end();
        }
        cancelLeave(room);
        for (const alias of room.aliases.keys()) aliasOf.delete(alias);
        rooms.delete(code);
      } else {
        // Fallback for a crash, sleep or lost connection, when no "leaving" message arrives
        if (now() - room.publishedAt > 35_000) markTeacherOffline(room);
        for (const client of room.clients.keys()) client.write(': heartbeat\n\n');
      }
    }
    creates.prune();
    rejoins.prune();
    joins.prune();
    publishes.prune();
    logStats();
  };
  const timer = setInterval(sweep, 10_000);
  timer.unref();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/', express.json({ limit: '1kb' }), (req, res) => {
    sweep();
    if (creates.isLimited(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many rooms created. Try again in a minute.' });
      return;
    }
    if (rooms.size >= maxRooms) {
      res.status(503).json({ error: 'Room capacity reached. Please try again later.' });
      return;
    }
    if (req.body?.code !== undefined && typeof req.body.code !== 'string') {
      res.status(400).json({ error: 'Invalid room code.' });
      return;
    }
    if (typeof req.body?.pin !== 'string' || !validPin(req.body.pin)) {
      res.status(400).json({ error: 'Enter a room PIN (4–20 characters) so you can rejoin if disconnected.' });
      return;
    }
    const code = normalizeRoomCode(req.body?.code || randomBytes(4).toString('hex'));
    if (!validRoomCode(code)) {
      res.status(400).json({
        error:
          'Use 3–40 letters, numbers, hyphens (-) or underscores (_) for the room code, starting with a letter or number.',
      });
      return;
    }
    if (isReservedRoomCode(code)) {
      res.status(400).json({ error: `“${code}” is reserved. Choose another room code.` });
      return;
    }
    if (aliasOf.has(code)) {
      res.status(409).json({ error: 'That code is a student link for another room. Choose another room code.' });
      return;
    }
    const existing = rooms.get(code);
    if (existing) {
      res.status(409).json({
        error: existing.snapshot.ended
          ? 'That room recently ended. Enter its PIN and click Rejoin room to restart it, or choose another code.'
          : 'That room code is already in use. Enter its PIN and click Rejoin room, or choose another code.',
      });
      return;
    }
    const token = randomBytes(32).toString('hex');
    const pinSalt = randomBytes(16).toString('hex');
    const pinHash = hashPin(normalizePin(req.body.pin), pinSalt);
    rooms.set(code, {
      token,
      pinSalt,
      pinHash,
      touchedAt: now(),
      publishedAt: now(),
      clients: new Map(),
      peakReaders: 0,
      seenReaders: new Set(),
      aliases: new Map(),
      leaves: 0,
      snapshot: { ...emptyLecture(), revision: 0, teacherOnline: true, ended: false },
    });
    res.status(201).json({ code, token });
  });

  router.post('/:code/rejoin', express.json({ limit: '1kb' }), (req, res) => {
    sweep();
    const code = normalizeRoomCode(req.params.code);
    if (rejoins.isLimited(`${req.ip || 'unknown'}:${code}`)) {
      res.status(429).json({ error: 'Too many rejoin attempts. Try again in a minute.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found. Check the room code or create a new room.' });
      return;
    }
    if (typeof req.body?.pin !== 'string' || !validPin(req.body.pin)) {
      res.status(400).json({ error: 'Enter the room PIN (4–20 characters).' });
      return;
    }
    const attempt = hashPin(normalizePin(req.body.pin), room.pinSalt);
    if (attempt.length !== room.pinHash.length || !timingSafeEqual(attempt, room.pinHash)) {
      res.status(403).json({ error: 'Incorrect room PIN.' });
      return;
    }
    cancelLeave(room);
    room.token = randomBytes(32).toString('hex');
    room.touchedAt = room.publishedAt = now();
    room.snapshot = { ...room.snapshot, ended: false, teacherOnline: true, revision: room.snapshot.revision + 1 };
    broadcast(room, 'snapshot', room.snapshot);
    res.json({ code, token: room.token, snapshot: room.snapshot, aliases: aliasList(room) });
  });

  router.get('/:code/events', (req, res) => {
    const found = resolve(req.params.code);
    if (!found || isExpired(found.room)) {
      res.status(404).json({ error: 'Room not found. Check the code or ask your teacher for a new link.' });
      return;
    }
    const { room, roomCode, limit } = found;
    // Every link to a room shares its reader and join limits: it is still one class's stream
    if (room.clients.size >= 200 || joins.isLimited(`${req.ip || 'unknown'}:${roomCode}`)) {
      res.status(429).json({ error: 'Room connection limit reached.' });
      return;
    }
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 2000\n\n');
    // A random ID from the student's browser, never shown to anyone: it only makes counts accurate
    const reader = validReaderId(req.query.reader) ? req.query.reader : `once-${randomBytes(8).toString('hex')}`;
    room.clients.set(res, { code: normalizeRoomCode(req.params.code), reader });
    if (room.seenReaders.size < MAX_SEEN_READERS) room.seenReaders.add(reader);
    room.peakReaders = Math.max(room.peakReaders, connectedReaders(room));
    res.on('close', () => room.clients.delete(res));
    // Before the first snapshot, so a limited page never shows what its link does not allow
    const access: RoomAccess = { limit };
    send(res, 'access', access);
    send(res, 'snapshot', room.snapshot);
  });

  router.get('/:code', (req, res) => {
    const found = resolve(req.params.code);
    if (!found || isExpired(found.room)) {
      res.status(404).json({ error: 'Room not found. Check the code or ask your teacher for a new link.' });
      return;
    }
    res.json({ ended: found.room.snapshot.ended, limit: found.limit });
  });

  router.use('/:code', (req, res, next) => {
    const room = rooms.get(normalizeRoomCode(req.params.code));
    if (!room) {
      res.status(404).json({ error: 'This room is no longer available. Create a new room and share its link.' });
      return;
    }
    const token = req.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const expected = Buffer.from(room.token);
    const actual = Buffer.from(token);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      res.status(403).json({ error: 'Only the teacher can change this room.' });
      return;
    }
    res.locals.room = room;
    // Read before the body arrives, so a slow update keeps its place in line (see PUT)
    res.locals.leaves = room.leaves;
    next();
  });
  // A teacher page is closing or reloading. Wait briefly so a quick return never alarms students.
  router.post('/:code/leave', (_req, res) => {
    const room: Room = res.locals.room;
    cancelLeave(room);
    if (room.snapshot.teacherOnline) {
      room.leaves++;
      room.leaveTimer = setTimeout(() => markTeacherOffline(room), leaveGraceMs);
      room.leaveTimer.unref();
    }
    res.json({ ok: true });
  });
  router.put('/:code', express.json({ limit: MAX_ROOM_FILE_BYTES }), (req, res) => {
    const room: Room = res.locals.room;
    if (room.snapshot.ended) {
      res.status(410).json({ error: 'This room has ended. Create a new room to continue.' });
      return;
    }
    if (publishes.isLimited(room.token)) {
      res.status(429).json({ error: 'Too many updates. Reconnecting shortly.' });
      return;
    }
    try {
      const patch = parsePatch(req.body);
      const next = { ...applyPatch(room.snapshot, patch), revision: room.snapshot.revision + 1, teacherOnline: true };
      if (Buffer.byteLength(JSON.stringify(next)) > MAX_ROOM_FILE_BYTES)
        throw new Error('Room is full. Export and clear the transcript to continue.');
      room.snapshot = next;
      room.touchedAt = room.publishedAt = now();
      // The teacher is back, unless this update was already on its way when their page closed
      if (res.locals.leaves === room.leaves) cancelLeave(room);
      broadcast(room, 'patch', { ...patch, revision: next.revision, teacherOnline: true, ended: false });
      const body: RoomPublishResponse = {
        revision: next.revision,
        readers: readersOf(room, normalizeRoomCode(req.params.code)),
      };
      res.json(body);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid room update.' });
    }
  });
  // Extra student links for this room. Only the teacher (with the room's own code) can change them.
  router.get('/:code/aliases', (_req, res) => {
    res.json({ aliases: aliasList(res.locals.room) });
  });
  router.post('/:code/aliases', express.json({ limit: '1kb' }), (req, res) => {
    const room: Room = res.locals.room;
    const roomCode = normalizeRoomCode(req.params.code);
    if (typeof req.body?.code !== 'string' || !isStudentLimit(req.body?.limit)) {
      res.status(400).json({ error: 'Enter a link code and choose what it allows.' });
      return;
    }
    const alias = normalizeRoomCode(req.body.code);
    if (!validRoomCode(alias)) {
      res.status(400).json({
        error:
          'Use 3–40 letters, numbers, hyphens (-) or underscores (_) for the link code, starting with a letter or number.',
      });
      return;
    }
    if (isReservedRoomCode(alias)) {
      res.status(400).json({ error: `“${alias}” is reserved. Choose another link code.` });
      return;
    }
    if (alias === roomCode || room.aliases.has(alias)) {
      res.status(409).json({ error: 'This room already has that link.' });
      return;
    }
    if (rooms.has(alias) || aliasOf.has(alias)) {
      res.status(409).json({ error: 'That code is already in use. Choose another link code.' });
      return;
    }
    if (room.aliases.size >= MAX_ROOM_ALIASES) {
      res.status(400).json({ error: `A room can have up to ${MAX_ROOM_ALIASES} extra student links.` });
      return;
    }
    room.aliases.set(alias, req.body.limit);
    aliasOf.set(alias, roomCode);
    res.status(201).json({ aliases: aliasList(room) });
  });
  router.delete('/:code/aliases/:alias', (req, res) => {
    const room: Room = res.locals.room;
    const alias = normalizeRoomCode(req.params.alias);
    if (!room.aliases.has(alias)) {
      res.status(404).json({ error: 'This room has no such link.' });
      return;
    }
    room.aliases.delete(alias);
    aliasOf.delete(alias);
    // Students on a removed link now see the waiting page, as if the room had expired
    for (const [client, { code }] of room.clients) {
      if (code !== alias) continue;
      send(client, 'expired', {});
      client.end();
      room.clients.delete(client);
    }
    res.json({ aliases: aliasList(room) });
  });
  router.delete('/:code', (req, res) => {
    const room: Room = res.locals.room;
    cancelLeave(room);
    room.snapshot = {
      ...room.snapshot,
      ended: true,
      isListening: false,
      interim: '',
      liveTranslations: {},
      teacherOnline: false,
      revision: room.snapshot.revision + 1,
    };
    room.touchedAt = now();
    broadcast(room, 'snapshot', room.snapshot);
    const body: RoomEndResponse = { ok: true, readers: readersOf(room, normalizeRoomCode(req.params.code)) };
    res.json(body);
  });

  return {
    router,
    sweep,
    close: () => {
      clearInterval(timer);
      for (const room of rooms.values()) {
        cancelLeave(room);
        for (const client of room.clients.keys()) client.end();
      }
      rooms.clear();
      aliasOf.clear();
    },
  };
}
