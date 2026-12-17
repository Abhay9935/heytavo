import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

const digest = (key) => createHash('sha256').update(key).digest('hex');
const random = () => randomBytes(32).toString('hex');
const validLogin = (value) => typeof value === 'string' && /^[a-z][a-z0-9_-]{2,29}$/i.test(value);
const validPassword = (value) => typeof value === 'string' && value.length >= 12 && value.length <= 128;

export function openStore(file, initial) {
  const db = new DatabaseSync(file);
  function addUser(login, password, role) {
    const salt = random();
    const hash = salt + ':' + scryptSync(password, salt, 64).toString('hex');
    return db.prepare('INSERT OR IGNORE INTO staff(login,hash,role) VALUES(?,?,?)').run(login, hash, role)
      .changes;
  }
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (!version && initial && validLogin(initial.login) && validPassword(initial.password)) {
      db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
      addUser(initial.login, initial.password, 'manager');
    } else if (version !== 1)
      throw new Error('Initialize with a valid manager and review the migration.');
    if (!db.prepare("SELECT 1 FROM staff WHERE role='manager'").get())
      throw new Error('Missing manager.');
    return { db, addUser };
  } catch (error) {
    db.close();
    throw error;
  }
}

const buckets = new Map();
function limited(group) {
  const now = Date.now();
  for (const [key, value] of buckets) if (value.end <= now) buckets.delete(key);
  const bucket = buckets.get(group) || { count: 0, end: now + 60000 };
  buckets.set(group, bucket);
  return ++bucket.count > 15;
}

// Explicit method and path dispatch. No SQL, file paths or commands from clients.
export function api(store, action, method, body, cookie, scope, base) {
  const { db, addUser } = store;
  const fail = (status, error) => ({ status, data: { error } });
  const ok = (data, token) => ({
    status: 200,
    data,
    ...(token !== undefined && {
      cookie:
        'session=' +
        token +
        '; Path=' +
        base +
        '; HttpOnly; SameSite=Strict; Max-Age=' +
        (token ? 3600 : 0),
    }),
  });
  const post = method === 'POST';
  const token = cookie?.match(/(?:^|; *)session=([a-f0-9]{64})(?:;|$)/)?.[1] || '';
  if (method === 'GET' && action === 'health') {
    db.prepare('SELECT id, state FROM requests LIMIT 1').get();
    return ok({ database: true, schema: db.prepare('PRAGMA user_version').get().user_version });
  }
  if (post && (!body || typeof body !== 'object' || Array.isArray(body)))
    return fail(400, 'Expected a JSON object.');
  if (post && action === 'submit') {
    if (limited(scope + 'submit')) return fail(429, 'Try again in a minute.');
    if (
      typeof body.message !== 'string' ||
      !body.message.trim() ||
      body.message.length > 1000 ||
      typeof body.reference !== 'string' ||
      !/^[a-f0-9-]{36}$/i.test(body.reference)
    )
      return fail(400, 'Use a valid reference and 1–1000 characters.');
    const result = db
      .prepare('INSERT INTO requests(reference,message) VALUES(?,?) ON CONFLICT(reference) DO NOTHING')
      .run(body.reference, body.message.trim());
    return result.changes ? ok({ received: true }) : fail(409, 'This request was already received.');
  }
  if (post && action === 'login') {
    if (limited(scope + 'login')) return fail(429, 'Try again in a minute.');
    const user =
      validLogin(body.login) && db.prepare('SELECT * FROM staff WHERE login=?').get(body.login);
    const [salt, hash] = user ? user.hash.split(':') : [random(), '00'.repeat(64)];
    if (
      !validPassword(body.password) ||
      !timingSafeEqual(scryptSync(body.password, salt, 64), Buffer.from(hash, 'hex')) ||
      !user
    )
      return fail(401, 'Check your username and password.');
    const session = random();
    db.prepare('DELETE FROM sessions WHERE expires<=? OR digest=?').run(Date.now(), digest(token));
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(session), user.id, Date.now() + 3600000);
    return ok({ role: user.role }, session);
  }
  if (post && action === 'logout') {
    db.prepare('DELETE FROM sessions WHERE digest=?').run(digest(token));
    return ok({ signedOut: true }, '');
  }
  const actor = db
    .prepare(
      'SELECT staff.* FROM sessions JOIN staff ON staff.id=sessions.staff_id WHERE digest=? AND expires>?',
    )
    .get(digest(token), Date.now());
  if (!actor) return fail(401, 'Sign in to view private records.');
  if (method === 'GET' && action === 'requests') {
    return ok({
      role: actor.role,
      items: db.prepare('SELECT id,message,state,created FROM requests ORDER BY id DESC LIMIT 100').all(),
    });
  }
  if (post && action === 'reviewer') {
    if (actor.role !== 'manager') return fail(403, 'Manager access required.');
    if (limited(scope + 'staff')) return fail(429, 'Try again in a minute.');
    if (!validLogin(body.login) || !validPassword(body.password))
      return fail(400, 'Use a valid username and 12–128 character password.');
    return addUser(body.login, body.password, 'reviewer')
      ? ok({ created: true })
      : fail(409, 'Username already in use.');
  }
  if (post && action === 'decide') {
    if (!Number.isSafeInteger(body.id) || !['accepted', 'declined'].includes(body.state))
      return fail(400, 'Choose a record and decision.');
    const result = db
      .prepare("UPDATE requests SET state=?, reviewer=? WHERE id=? AND state='pending'")
      .run(body.state, actor.id, body.id);
    return result.changes
      ? ok({ changed: true })
      : fail(409, 'Already decided or unavailable. Refresh the list.');
  }
  return fail(404, 'Unknown operation.');
}
