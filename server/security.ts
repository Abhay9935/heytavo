import { getApps, initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import type { IncomingMessage } from "http";
import { createWindowLimiter, enforceUserRateLimit } from './rateLimit';
import { authFailure } from './authFailure';

const firebaseConfigProjectId = (() => {
  try {
    return JSON.parse(process.env.FIREBASE_CONFIG || "{}")?.projectId || "";
  } catch {
    return "";
  }
})();

const projectId =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.VITE_FIREBASE_PROJECT_ID ||
  process.env.GCLOUD_PROJECT ||
  process.env.GOOGLE_CLOUD_PROJECT ||
  firebaseConfigProjectId ||
  "";


if (projectId && getApps().length === 0) {
  // ID token verification only needs the Firebase project identity. On Cloud Run/Firebase,
  // applicationDefault() uses the service account attached to the runtime.
  initializeApp({
    credential: applicationDefault(),
    projectId,
  });
}

export interface VerifiedRequestUser {
  uid: string;
  email?: string;
}

export async function verifyFirebaseRequest(
  req: IncomingMessage,
  verifyIdToken: (token: string, checkRevoked: boolean) => Promise<DecodedIdToken> = (token, checkRevoked) => getAuth().verifyIdToken(token, checkRevoked),
): Promise<VerifiedRequestUser | null> {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer ([^\s,]+)$/i);
  if (!match) throw Object.assign(new Error('Authentication required.'), { statusCode: 401 });
  if (!projectId) {
    const error = new Error(
      "Server Firebase project configuration is missing.",
    );
    (error as any).statusCode = 503;
    throw error;
  }

  let decoded;
  try {
    // Signature/expiry verification works locally without privileged Google credentials.
    // Revocation checks additionally call Firebase Auth's backend and therefore require
    // runtime service-account credentials; enable that stricter check in production only.
    decoded = await verifyIdToken(match[1], process.env.NODE_ENV === "production");
  } catch (cause) {
    console.warn('[Firebase Auth] ID token verification rejected.');
    throw authFailure(cause);
  }
  await enforceUserRateLimit(decoded.uid, req.url || '/api');
  return { uid: decoded.uid, email: decoded.email };
}

const connectionLimit = createWindowLimiter();
export function enforceRateLimit(req: IncomingMessage): void {
  // Never trust client-controlled X-Forwarded-For. This coarse connection budget
  // complements per-UID quotas. At a shared proxy, add an edge/WAF IP limit.
  connectionLimit((req.socket.remoteAddress || 'unknown').slice(0, 128), 120);
}
