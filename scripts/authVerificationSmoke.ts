import assert from 'node:assert/strict';
import type { IncomingMessage } from 'node:http';
import { getAuth } from 'firebase-admin/auth';

process.env.FIREBASE_PROJECT_ID = 'demo-heytavo-auth-verification';
const { verifyFirebaseRequest } = await import('../server/security');
const request = (headers: IncomingMessage['headers']) => ({ headers }) as IncomingMessage;
await assert.rejects(verifyFirebaseRequest(request({})), { statusCode: 401 });

const auth = getAuth();
const originalVerify = auth.verifyIdToken;
const originalReport = console.error;
const reports: unknown[][] = [];
console.error = (...args: unknown[]) => { reports.push(args); };

const bearer = request({ authorization: 'Bearer fixture-auth-token' });
try {
  auth.verifyIdToken = async () => ({ uid: 'fixture-user' }) as Awaited<ReturnType<typeof originalVerify>>;
  assert.deepEqual(await verifyFirebaseRequest(bearer), { uid: 'fixture-user', email: undefined });

  for (const [code, message, statusCode] of [
    ['auth/argument-error', 'Invalid fixture token', 401],
    ['auth/id-token-revoked', 'Revoked fixture token', 401],
    ['auth/user-disabled', 'Disabled fixture account', 401],
    ['app/invalid-credential', 'Fixture service identity rejected', 503],
    ['auth/internal-error', 'Fixture Auth service failed', 503],
    ['auth/argument-error', ' Error fetching public keys for Google certs:', 503],
  ] as const) {
    auth.verifyIdToken = async () => {
      throw Object.assign(new Error(`${message} private-fixture-context`), { code });
    };
    await assert.rejects(verifyFirebaseRequest(bearer), { statusCode });
  }
  assert.equal(reports.length, 3);
  assert.ok(!JSON.stringify(reports).includes('private-fixture-context'));
} finally {
  auth.verifyIdToken = originalVerify;
  console.error = originalReport;
}
console.log('Firebase token verification distinguishes rejected sessions from service failures.');
