import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { isAbsolute, join } from 'node:path';
import { getFirestore } from 'firebase-admin/firestore';
import { api, openStore } from '../src/studio/records/records.mjs';
import { verifyFirebaseRequest } from './security';
import { checkpoint, dataPreview, previewDatabase } from './studioOperations';

const firebase = {
  verify: verifyFirebaseRequest,
  async owns(uid: string, id: string) {
    const project = await getFirestore().collection('projects').doc(id).get();
    return project.exists && project.data()?.ownerId === uid;
  },
};
const budgets = new Map<string, { until: number; count: number }>();
const sessions = new Map<string, { until: number; cookie: string }>();
function limited(uid: string) {
  const now = Date.now();
  for (const [key, bucket] of budgets) if (bucket.until <= now) budgets.delete(key);
  for (const [key, session] of sessions) if (session.until <= now) sessions.delete(key);
  if (!budgets.has(uid) && budgets.size >= 5000) return true;
  const bucket = budgets.get(uid) || { until: now + 60000, count: 0 };
  budgets.set(uid, bucket);
  return ++bucket.count > 60;
}
export const studioConfigured = () =>
  isAbsolute(process.env.WORKSPACE_DATA_DIR || '') && process.env.WORKSPACE_MENTOR_ONLY !== 'true';

// The only identity accepted in the deployed gateway is a verified Firebase user.
// Each operation rechecks saved ownership, including reads and staff sessions.
export async function handleWorkspaceStudio(
  req: IncomingMessage,
  res: ServerResponse,
  identity = firebase,
) {
  const send = (status: number, data: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const fail = (status: number, error: string) => send(status, { error });
  const match = req.url?.match(
    /^\/api\/workspace\/studio\/([a-zA-Z0-9_-]{1,128})\/(save|list|restore|test|data|records|simulate)$/i,
  );
  if (!match || req.method !== 'POST') return fail(404, 'Unknown project operation.');
  const [, id, action] = match;
  const user = await identity.verify(req).catch(() => null);
  if (!user?.uid) return fail(401, 'Sign in again to use the workspace.');
  if (!studioConfigured()) return fail(503, 'The workspace needs persistent storage.');
  if (limited(user.uid)) return fail(429, 'Please wait a minute before retrying.');
  if (!(await identity.owns(user.uid, id)))
    return fail(404, 'Save this project to your account before continuing.');
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415, 'Send JSON.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2_000_000) return fail(413, 'Project request too large.');
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {}
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return fail(400, 'Expected a JSON object.');
  const scope = createHash('sha256')
    .update(JSON.stringify([user.uid, id]))
    .digest('hex');
  const directory = join(process.env.WORKSPACE_DATA_DIR!, scope);
  const apps = join(directory, 'apps');
  if (action === 'records') {
    const { action: op, clientId } = body;
    if (
      typeof clientId !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(clientId) ||
      !['health', 'requests', 'submit', 'login', 'logout', 'decide', 'reviewer'].includes(op)
    )
      return fail(400, 'Unknown inbox operation.');
    const file = previewDatabase(directory, apps);
    if (!file) return fail(404, 'Create the database first.');
    const key = scope + clientId;
    if (op === 'login' && !sessions.has(key) && sessions.size >= 5000)
      return fail(429, 'Please retry later.');
    const store = openStore(file, undefined);
    try {
      const result = api(
        store,
        op,
        ['health', 'requests'].includes(op) ? 'GET' : 'POST',
        body.body,
        sessions.get(key)?.cookie,
        scope,
        '/',
      );
      const { status, data } = result;
      const cookie = 'cookie' in result ? result.cookie : undefined;
      if (op === 'logout' || status === 401) sessions.delete(key);
      else if (cookie) sessions.set(key, { until: Date.now() + 3600000, cookie });
      // The manager session stays on the host. Never send cookies to the iframe.
      return send(200, { status, data });
    } finally {
      store.db.close();
    }
  }
  const cancel = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) cancel.abort();
  });
  const result =
    action === 'data'
      ? dataPreview(directory, apps, body)
      : await checkpoint(directory, action, body, cancel.signal);
  return send(result.status, result.data);
}
