const STORAGE_KEY = 'overheard.readerId';

/**
 * A random ID for this browser, so the teacher's counts treat a reconnecting or reloaded student
 * page as the same student. It is not tied to a name or account, and the server keeps it only in
 * memory, to count, for as long as the room lasts.
 */
export function loadReaderId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && /^[A-Za-z0-9-]{8,64}$/.test(saved)) return saved;
    const fresh = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, fresh);
    return fresh;
  } catch {
    // Storage refused (private mode, policy): this page load still counts once
    return typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : String(Math.random()).slice(2, 18);
  }
}
