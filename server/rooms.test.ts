import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { request as httpRequest, type Server } from 'node:http';
import { createRoomRouter, formatEvent, writeEvent, type EventWriter } from './rooms';
import { emptyLecture, MAX_ROOM_FILE_BYTES } from '../src/rooms/protocol';

let server: Server;
let service: ReturnType<typeof createRoomRouter>;
let base: string;
let clock = 1000;
const LEAVE_GRACE_MS = 300;
const streams: AbortController[] = [];
beforeEach(async () => {
  clock = 1000;
  service = createRoomRouter({ now: () => clock, leaveGraceMs: LEAVE_GRACE_MS });
  const app = express();
  app.use('/api/rooms', service.router);
  server = await new Promise<Server>((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    instance.once('error', reject);
  });
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/rooms`;
});
afterEach(async () => {
  for (const controller of streams.splice(0)) controller.abort();
  service.close();
  server?.closeAllConnections();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
});
const request = (path: string, method = 'GET', body?: unknown, token?: string) =>
  fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const create = async (code = 'science-101', pin = '1234') => (await request('', 'POST', { code, pin })).json();
const patch = (text = 'Gravity pulls objects down.') => ({
  ...emptyLecture(),
  selectedLangs: ['es'],
  entries: [
    {
      id: 'one',
      timestamp: 1000,
      english: text,
      translations: { es: 'La gravedad atrae los objetos.' },
      failedLangs: {},
    },
  ],
  removedIds: [],
  isListening: true,
  interim: 'Our next topic',
  liveTranslations: { es: 'Nuestro siguiente tema' },
});

async function stream(code: string, readerId?: string) {
  const controller = new AbortController();
  streams.push(controller);
  const query = readerId ? `?reader=${readerId}` : '';
  const response = await fetch(`${base}/${code}/events${query}`, { signal: controller.signal });
  expect(response.status).toBe(200);
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  // The `access` event (what this link allows) comes first; keep it aside for `limit()`
  let limit: string | undefined;
  const next = async () => {
    while (true) {
      const end = buffer.indexOf('\n\n');
      if (end >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const event = /^event: (.+)$/m.exec(block)?.[1];
        const data = /^data: (.+)$/m.exec(block)?.[1];
        if (event === 'access' && data && limit === undefined) limit = JSON.parse(data).limit;
        else if (event && data) return { event, data: JSON.parse(data) };
      } else {
        const { value, done } = await reader.read();
        if (done) throw new Error('Unexpected closed stream');
        buffer += decoder.decode(value, { stream: true });
      }
    }
  };
  return Object.assign(next, { limit: () => limit });
}

// Reads raw SSE bytes until the first complete block for `event`, so tests can compare the
// exact wire format (field order, blank-line terminator) rather than the parsed JSON.
async function rawStream(code: string) {
  const controller = new AbortController();
  streams.push(controller);
  const response = await fetch(`${base}/${code}/events`, { signal: controller.signal });
  expect(response.status).toBe(200);
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  return async (event: string) => {
    while (true) {
      const start = buffer.indexOf(`event: ${event}\n`);
      const end = start >= 0 ? buffer.indexOf('\n\n', start) : -1;
      if (end >= 0) {
        const block = buffer.slice(start, end + 2);
        buffer = buffer.slice(end + 2);
        return block;
      }
      const { value, done } = await reader.read();
      if (done) throw new Error('Unexpected closed stream');
      buffer += decoder.decode(value, { stream: true });
    }
  };
}

describe('live classroom rooms', () => {
  it('sends every student byte-identical, correctly framed patch and snapshot events', async () => {
    const { code, token } = await create();
    const readers = [await rawStream(code), await rawStream(code), await rawStream(code)];
    for (const read of readers) await read('snapshot');
    await request(`/${code}`, 'PUT', patch(), token);
    const patches = await Promise.all(readers.map((read) => read('patch')));
    expect(new Set(patches).size).toBe(1);
    expect(patches[0]).toMatch(/^event: patch\ndata: [^\n]+\n\n$/);
    const sent = JSON.parse(patches[0].slice('event: patch\ndata: '.length));
    expect(sent).toMatchObject({ revision: 1, teacherOnline: true, ended: false, interim: 'Our next topic' });
    await request(`/${code}`, 'DELETE', undefined, token);
    const ended = await Promise.all(readers.map((read) => read('snapshot')));
    expect(new Set(ended).size).toBe(1);
    expect(ended[0]).toMatch(/^event: snapshot\ndata: [^\n]+\n\n$/);
    expect(JSON.parse(ended[0].slice('event: snapshot\ndata: '.length))).toMatchObject({ ended: true, revision: 2 });
  });
  it('requires a valid PIN, issues private teacher credentials, and rejects unauthorized writes or collisions', async () => {
    expect((await request('', 'POST', { code: 'science-101' })).status).toBe(400);
    expect((await request('', 'POST', { code: 'science-101', pin: '12' })).status).toBe(400);
    // Names used by the app or the GitHub Pages short-link site cannot become rooms
    expect((await request('', 'POST', { code: 'OverHeard', pin: '1234' })).status).toBe(400);
    // Letters, numbers, hyphens and underscores; capitals become lowercase
    expect((await request('', 'POST', { code: 'murphy cse 4a', pin: '1234' })).status).toBe(400);
    expect((await request('', 'POST', { code: '_murphy', pin: '1234' })).status).toBe(400);
    const underscored = await request('', 'POST', { code: 'MURPHY_CSE_4A', pin: '1234' });
    expect(underscored.status).toBe(201);
    expect((await underscored.json()).code).toBe('murphy_cse_4a');
    const { code, token } = await create();
    expect(token).toHaveLength(64);
    expect((await request('', 'POST', { code, pin: '1234' })).status).toBe(409);
    expect((await request(`/${code}`, 'PUT', patch())).status).toBe(403);
    expect((await request(`/${code}`, 'DELETE', undefined, 'wrong')).status).toBe(403);
    expect((await request(`/${code}`, 'PUT', patch(), token)).status).toBe(200);
    expect(JSON.stringify(await (await request(`/${code}`)).json())).not.toContain(token);
    expect((await request('/missing-room')).status).toBe(404);
  });
  it('streams interim text and translations to two students, catches late joins up, and ends the room', async () => {
    const { code, token } = await create();
    const first = await stream(code);
    const second = await stream(code);
    expect((await first()).data.entries).toEqual([]);
    await second();
    await request(`/${code}`, 'PUT', patch(), token);
    for (const next of [first, second]) {
      const event = await next();
      expect(event.event).toBe('patch');
      expect(event.data.liveTranslations.es).toBe('Nuestro siguiente tema');
      expect(event.data.entries[0].translations.es).toBe('La gravedad atrae los objetos.');
      expect(JSON.stringify(event)).not.toContain(token);
    }
    const late = await stream(code);
    expect((await late()).data.entries).toHaveLength(1);
    await request(`/${code}`, 'DELETE', undefined, token);
    expect((await first()).data.ended).toBe(true);
    expect((await request(`/${code}`, 'PUT', patch(), token)).status).toBe(410);
  });
  it('rejects malformed updates atomically and supports clear/import replacement', async () => {
    const { code, token } = await create();
    await request(`/${code}`, 'PUT', patch(), token);
    expect(
      (
        await request(
          `/${code}`,
          'PUT',
          { ...patch(), entries: [{ ...patch().entries[0], english: 'x'.repeat(501) }] },
          token
        )
      ).status
    ).toBe(400);
    let next = await stream(code);
    expect((await next()).data.entries[0].english).toBe('Gravity pulls objects down.');
    await request(
      `/${code}`,
      'PUT',
      {
        ...patch('Imported lesson'),
        reset: true,
        entries: [{ ...patch('Imported lesson').entries[0], id: 'imported' }],
      },
      token
    );
    next = await stream(code);
    expect((await next()).data.entries.map((row: { id: string }) => row.id)).toEqual(['imported']);
    await request(`/${code}`, 'PUT', { ...emptyLecture(), entries: [], removedIds: ['imported'] }, token);
    next = await stream(code);
    expect((await next()).data.entries).toEqual([]);
  });
  it('marks disconnected teachers offline, resumes on publish, and expires idle rooms', async () => {
    const { code, token } = await create();
    await request(`/${code}`, 'PUT', patch(), token);
    const next = await stream(code);
    await next();
    clock += 36_000;
    service.sweep();
    expect((await next()).data.teacherOnline).toBe(false);
    await request(`/${code}`, 'PUT', { ...patch(), entries: [] }, token);
    expect((await next()).data.teacherOnline).toBe(true);
    clock += 9 * 60 * 60_000;
    expect((await request(`/${code}`)).status).toBe(404);
    expect((await request(`/${code}/events`)).status).toBe(404);
    service.sweep();
    expect((await next()).event).toBe('expired');
    expect((await request(`/${code}`)).status).toBe(404);
  });
  it('tells students soon after the teacher page closes, and requires the teacher credential', async () => {
    const { code, token } = await create();
    await request(`/${code}`, 'PUT', patch(), token);
    const next = await stream(code);
    expect((await next()).data.teacherOnline).toBe(true);
    expect((await request(`/${code}/leave`, 'POST', undefined, 'wrong')).status).toBe(403);
    expect((await request(`/${code}/leave`, 'POST', undefined, token)).status).toBe(200);
    // The clock never moves, so this is the closing message and not the 35-second fallback
    const away = (await next()).data;
    expect(away).toMatchObject({ teacherOnline: false, isListening: false, interim: '', ended: false });
    expect(away.entries).toHaveLength(1);
    await request(`/${code}`, 'PUT', patch(), token);
    expect((await next()).data.teacherOnline).toBe(true);
  });
  it('never shows the teacher as gone when they return by update or PIN within the wait', async () => {
    const { code, token } = await create('quick-back', '9876');
    await request(`/${code}/leave`, 'POST', undefined, token);
    await request(`/${code}`, 'PUT', patch(), token);
    await new Promise((resolve) => setTimeout(resolve, LEAVE_GRACE_MS + 100));
    let next = await stream(code);
    expect((await next()).data.teacherOnline).toBe(true);

    await request(`/${code}/leave`, 'POST', undefined, token);
    await request(`/${code}/rejoin`, 'POST', { pin: '9876' });
    await new Promise((resolve) => setTimeout(resolve, LEAVE_GRACE_MS + 100));
    next = await stream(code);
    expect((await next()).data.teacherOnline).toBe(true);
  });
  it('does not count an update sent before the page closed as the teacher coming back', async () => {
    const { code, token } = await create();
    await request(`/${code}`, 'PUT', patch(), token);
    const body = JSON.stringify(patch('The last words before the tab closed.'));
    const slow = httpRequest(`${base}/${code}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        Authorization: `Bearer ${token}`,
      },
    });
    const finished = new Promise<number | undefined>((resolve, reject) => {
      slow.on('error', reject);
      slow.on('response', (response) => {
        response.resume();
        resolve(response.statusCode);
      });
    });
    slow.write(body.slice(0, 20));
    await new Promise((resolve) => setTimeout(resolve, 50));
    await request(`/${code}/leave`, 'POST', undefined, token);
    slow.end(body.slice(20));
    expect(await finished).toBe(200);
    const next = await stream(code);
    const saved = (await next()).data;
    expect(saved).toMatchObject({ teacherOnline: true });
    expect(saved.entries[0].english).toBe('The last words before the tab closed.');
    expect((await next()).data.teacherOnline).toBe(false);
  });
  it('lets a teacher rejoin an active room with matching PIN, rotates token, and preserves student streams', async () => {
    const { code, token: originalToken } = await create('bio-202', '9876');
    await request(`/${code}`, 'PUT', patch('Cell division begins.'), originalToken);
    clock += 36_000;
    service.sweep();
    const student = await stream(code);
    const initial = await student();
    expect(initial.data.teacherOnline).toBe(false);
    expect(initial.data.entries).toHaveLength(1);

    expect((await request('/missing-room/rejoin', 'POST', { pin: '9876' })).status).toBe(404);
    expect((await request(`/${code}/rejoin`, 'POST', { pin: '0000' })).status).toBe(403);

    const rejoinRes = await request(`/${code}/rejoin`, 'POST', { pin: '9876' });
    expect(rejoinRes.status).toBe(200);
    const rejoined = await rejoinRes.json();
    expect(rejoined.code).toBe(code);
    expect(rejoined.token).toHaveLength(64);
    expect(rejoined.token).not.toBe(originalToken);
    expect(rejoined.snapshot.entries[0].english).toBe('Cell division begins.');
    expect(rejoined.snapshot.teacherOnline).toBe(true);
    expect(JSON.stringify(rejoined)).not.toContain('9876');

    const updated = await student();
    expect(updated.event).toBe('snapshot');
    expect(updated.data.teacherOnline).toBe(true);

    expect((await request(`/${code}`, 'PUT', patch('Old tab write'), originalToken)).status).toBe(403);
    expect((await request(`/${code}`, 'PUT', patch('Resumed lesson'), rejoined.token)).status).toBe(200);
    expect((await student()).event).toBe('patch');

    await request(`/${code}`, 'DELETE', undefined, rejoined.token);
    expect((await student()).data.ended).toBe(true);
    expect((await request(`/${code}/rejoin`, 'POST', { pin: '0000' })).status).toBe(403);

    const restartedRes = await request(`/${code}/rejoin`, 'POST', { pin: '9876' });
    expect(restartedRes.status).toBe(200);
    const restarted = await restartedRes.json();
    expect(restarted.snapshot.ended).toBe(false);
    expect(restarted.snapshot.teacherOnline).toBe(true);
    const wakeUp = await student();
    expect(wakeUp.event).toBe('snapshot');
    expect(wakeUp.data.ended).toBe(false);
    expect(wakeUp.data.teacherOnline).toBe(true);
    expect((await request(`/${code}`, 'PUT', patch('After restart'), rejoined.token)).status).toBe(403);
    expect((await request(`/${code}`, 'PUT', patch('After restart'), restarted.token)).status).toBe(200);
  });
});

describe('connected students (teacher only)', () => {
  const readers = async (code: string, token: string) =>
    (await (await request(`/${code}`, 'PUT', patch(), token)).json()).readers;

  it('counts students per link, keeps the peak, and reports it when the room ends', async () => {
    const { code, token } = await create('murphy-p3');
    await request(`/${code}/aliases`, 'POST', { code: 'murphy-p3-esl2', limit: 'listen-english' }, token);
    expect(await readers(code, token)).toEqual({
      now: 0,
      peak: 0,
      joined: 0,
      byLink: { 'murphy-p3': 0, 'murphy-p3-esl2': 0 },
    });

    const opened = [
      await stream(code, 'student-aaaa'),
      await stream(code, 'student-bbbb'),
      await stream('murphy-p3-esl2', 'student-cccc'),
    ];
    for (const next of opened) await next();
    expect(await readers(code, token)).toEqual({
      now: 3,
      peak: 3,
      joined: 3,
      byLink: { 'murphy-p3': 2, 'murphy-p3-esl2': 1 },
    });

    // A student closes their tab: the count drops, the peak and the different students stay
    streams[0].abort();
    await expect.poll(async () => (await readers(code, token)).now).toBe(2);
    expect(await readers(code, token)).toMatchObject({ peak: 3, joined: 3 });

    const ended = await (await request(`/${code}`, 'DELETE', undefined, token)).json();
    expect(ended).toEqual({
      ok: true,
      readers: { now: 2, peak: 3, joined: 3, byLink: { 'murphy-p3': 1, 'murphy-p3-esl2': 1 } },
    });
  });

  it('counts one student once across reconnects and second tabs', async () => {
    const { code, token } = await create('murphy-p3');
    // The same browser twice at once (a second tab, or a reconnect before the old stream closed)
    for (const next of [await stream(code, 'student-aaaa'), await stream(code, 'student-aaaa')]) await next();
    expect(await readers(code, token)).toMatchObject({ now: 1, peak: 1, joined: 1 });

    // It leaves and comes back: still one different student
    for (const controller of streams.splice(0)) controller.abort();
    await expect.poll(async () => (await readers(code, token)).now).toBe(0);
    await (
      await stream(code, 'student-aaaa')
    )();
    // A page with no (or a malformed) reader ID still counts, once per connection
    await (
      await stream(code)
    )();
    await (
      await stream(code, 'bad%20id!')
    )();
    expect(await readers(code, token)).toMatchObject({ now: 3, peak: 3, joined: 3 });
  });

  it('never shows the counts to students', async () => {
    const { code } = await create('murphy-p3');
    expect(await (await request(`/${code}`)).json()).toEqual({ ended: false, limit: 'full' });
    expect((await request(`/${code}`, 'PUT', patch())).status).toBe(403);
  });
});

describe('extra student links (aliases)', () => {
  const addAlias = (code: string, token: string, alias: string, limit = 'listen-english') =>
    request(`/${code}/aliases`, 'POST', { code: alias, limit }, token);

  it('opens the same live room from an alias and tells each student what their link allows', async () => {
    const { code, token } = await create('murphy-p3');
    const added = await addAlias(code, token, 'Murphy-P3-ESL3');
    expect(added.status).toBe(201);
    expect((await added.json()).aliases).toEqual([{ code: 'murphy-p3-esl3', limit: 'listen-english' }]);
    expect((await addAlias(code, token, 'murphy-p3-eng', 'english-only')).status).toBe(201);

    const main = await stream(code);
    const esl3 = await stream('murphy-p3-esl3');
    const english = await stream('murphy-p3-eng');
    for (const next of [main, esl3, english]) expect((await next()).event).toBe('snapshot');
    expect([main.limit(), esl3.limit(), english.limit()]).toEqual(['full', 'listen-english', 'english-only']);
    expect(await (await request('/murphy-p3-esl3')).json()).toEqual({ ended: false, limit: 'listen-english' });

    await request(`/${code}`, 'PUT', patch(), token);
    for (const next of [main, esl3, english])
      expect((await next()).data.entries[0].english).toBe('Gravity pulls objects down.');
  });

  it('validates alias codes and rejects collisions, reserved names and too many links', async () => {
    const { code, token } = await create('murphy-p3');
    const other = await create('jones-p1');
    expect((await addAlias(code, 'wrong', 'murphy-p3-esl3')).status).toBe(403);
    expect((await addAlias(code, token, 'x')).status).toBe(400);
    expect((await addAlias(code, token, 'bad code!')).status).toBe(400);
    expect((await addAlias(other.code, other.token, 'JONES_P1_ESL2', 'listen-english')).status).toBe(201);
    expect((await addAlias(other.code, other.token, '_jones-p1')).status).toBe(400);
    expect((await addAlias(code, token, 'overheard')).status).toBe(400);
    expect((await addAlias(code, token, 'murphy-p3-esl3', 'everything')).status).toBe(400);
    expect((await addAlias(code, token, code)).status).toBe(409);
    expect((await addAlias(code, token, 'jones-p1')).status).toBe(409);
    expect((await addAlias(code, token, 'murphy-p3-esl3')).status).toBe(201);
    expect((await addAlias(code, token, 'murphy-p3-esl3')).status).toBe(409);
    expect((await addAlias(other.code, other.token, 'murphy-p3-esl3')).status).toBe(409);
    // A new room cannot take a code that is already another room's link
    expect((await request('', 'POST', { code: 'murphy-p3-esl3', pin: '1234' })).status).toBe(409);
    for (let i = 2; i <= 5; i++) expect((await addAlias(code, token, `murphy-p3-g${i}`)).status).toBe(201);
    expect((await addAlias(code, token, 'murphy-p3-g6')).status).toBe(400);
    // Teacher routes only answer to the room's own code
    expect((await addAlias('murphy-p3-esl3', token, 'murphy-p3-x')).status).toBe(404);
    expect((await request('/murphy-p3-esl3', 'PUT', patch(), token)).status).toBe(404);
  });

  it('removes an alias: its students are sent away and the code is free again', async () => {
    const { code, token } = await create('murphy-p3');
    await addAlias(code, token, 'murphy-p3-esl3');
    const main = await stream(code);
    const esl3 = await stream('murphy-p3-esl3');
    await main();
    await esl3();
    expect((await request(`/${code}/aliases/nope`, 'DELETE', undefined, token)).status).toBe(404);
    expect((await request(`/${code}/aliases/murphy-p3-esl3`, 'DELETE', undefined, 'wrong')).status).toBe(403);
    const removed = await request(`/${code}/aliases/murphy-p3-esl3`, 'DELETE', undefined, token);
    expect(removed.status).toBe(200);
    expect((await removed.json()).aliases).toEqual([]);
    expect((await esl3()).event).toBe('expired');
    expect((await request('/murphy-p3-esl3')).status).toBe(404);
    expect((await request('/murphy-p3-esl3/events')).status).toBe(404);
    // The main link is untouched
    await request(`/${code}`, 'PUT', patch(), token);
    expect((await main()).event).toBe('patch');
    expect((await request('', 'POST', { code: 'murphy-p3-esl3', pin: '1234' })).status).toBe(201);
  });

  it('keeps aliases when the teacher rejoins with the PIN, and after the room ends', async () => {
    const { code, token } = await create('murphy-p3', '9876');
    await addAlias(code, token, 'murphy-p3-esl3', 'english-only');
    const rejoined = await (await request(`/${code}/rejoin`, 'POST', { pin: '9876' })).json();
    expect(rejoined.aliases).toEqual([{ code: 'murphy-p3-esl3', limit: 'english-only' }]);
    expect((await addAlias(code, token, 'murphy-p3-old-tab')).status).toBe(403);
    const listed = await request(`/${code}/aliases`, 'GET', undefined, rejoined.token);
    expect((await listed.json()).aliases).toEqual(rejoined.aliases);
    expect((await request(`/${code}/aliases`)).status).toBe(403);
    await request(`/${code}`, 'DELETE', undefined, rejoined.token);
    expect(await (await request('/murphy-p3-esl3')).json()).toEqual({ ended: true, limit: 'english-only' });
    const restarted = await (await request(`/${code}/rejoin`, 'POST', { pin: '9876' })).json();
    expect(restarted.aliases).toEqual([{ code: 'murphy-p3-esl3', limit: 'english-only' }]);
  });

  it('expires aliases with their room, freeing the codes', async () => {
    const { code, token } = await create('murphy-p3');
    await addAlias(code, token, 'murphy-p3-esl3');
    const esl3 = await stream('murphy-p3-esl3');
    await esl3();
    clock += 8 * 60 * 60_000 + 1;
    service.sweep();
    expect((await esl3()).event).toBe('expired');
    expect((await request('/murphy-p3-esl3')).status).toBe(404);
    expect((await request('', 'POST', { code: 'murphy-p3-esl3', pin: '1234' })).status).toBe(201);
  });

  it('counts students on every link toward the room reader and join limits', async () => {
    service.close();
    service = createRoomRouter({ now: () => clock, joinsPerMinute: 2 });
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const app = express();
    app.use('/api/rooms', service.router);
    server = await new Promise<Server>((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/rooms`;
    const { code, token } = await create('murphy-p3');
    await addAlias(code, token, 'murphy-p3-esl3');
    await stream(code);
    await stream('murphy-p3-esl3');
    expect((await request('/murphy-p3-esl3/events')).status).toBe(429);
    expect((await request(`/${code}/events`)).status).toBe(429);
  });
});

describe('school-network limits', () => {
  it('limits joins per room, so one busy class behind a shared IP does not block another', async () => {
    service.close();
    service = createRoomRouter({ now: () => clock, joinsPerMinute: 2 });
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const app = express();
    app.use('/api/rooms', service.router);
    server = await new Promise<Server>((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/rooms`;
    const a = await create('room-a');
    const b = await create('room-b');
    await stream(a.code);
    await stream(a.code);
    expect((await request(`/${a.code}/events`)).status).toBe(429);
    await stream(b.code);
  });
  it('lets a whole department create rooms from one IP at the same bell', async () => {
    for (let i = 0; i < 30; i++)
      expect((await request('', 'POST', { code: `teacher-${i}`, pin: '1234' })).status).toBe(201);
  });
});

describe('event writing', () => {
  const fakeReader = (writableLength = 0, destroyed = false) => {
    const written: string[] = [];
    let ended = false;
    const res = {
      destroyed,
      writableLength,
      write: (chunk: string) => {
        written.push(chunk);
        return true;
      },
      end: () => {
        ended = true;
      },
    } as unknown as EventWriter;
    return { res, written, isEnded: () => ended };
  };
  it('formats events exactly as the SSE wire format', () => {
    expect(formatEvent('patch', { a: 1 })).toBe('event: patch\ndata: {"a":1}\n\n');
  });
  it('checks each reader on its own: slow readers are dropped, closed ones skipped, the rest written', () => {
    const frame = formatEvent('patch', { revision: 3 });
    const healthy = fakeReader();
    const atLimit = fakeReader(MAX_ROOM_FILE_BYTES * 2);
    const slow = fakeReader(MAX_ROOM_FILE_BYTES * 2 + 1);
    const closed = fakeReader(0, true);
    for (const reader of [slow, healthy, closed, atLimit]) writeEvent(reader.res, frame);
    expect(healthy.written).toEqual([frame]);
    expect(atLimit.written).toEqual([frame]);
    expect(slow.written).toEqual([]);
    expect(slow.isEnded()).toBe(true);
    expect(closed.written).toEqual([]);
    expect(closed.isEnded()).toBe(false);
  });
});
