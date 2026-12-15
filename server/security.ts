import { getApps, initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { IncomingMessage } from "http";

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
const isProduction = process.env.NODE_ENV === "production";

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

const rejectedSessionCodes = new Set([
  "auth/argument-error",
  "auth/invalid-id-token",
  "auth/id-token-expired",
  "auth/id-token-revoked",
  "auth/user-disabled",
  "auth/user-not-found",
  "auth/tenant-id-mismatch",
]);

function isRejectedSession(cause: unknown): boolean {
  if (!cause || typeof cause !== "object" || !("code" in cause) ||
      typeof cause.code !== "string" || !rejectedSessionCodes.has(cause.code)) return false;
  // The Admin SDK wraps Google certificate fetch failures as auth/argument-error.
  return !(cause.code === "auth/argument-error" && cause instanceof Error &&
    cause.message.trimStart().startsWith("Error fetching public keys"));
}

export async function verifyFirebaseRequest(
  req: IncomingMessage,
): Promise<VerifiedRequestUser | null> {
  if (!projectId) {
    const error = new Error(
      "Server Firebase project configuration is missing.",
    );
    (error as any).statusCode = 503;
    throw error;
  }

  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const error = new Error("Authentication required.");
    (error as any).statusCode = 401;
    throw error;
  }

  try {
    // Signature/expiry verification works locally without privileged Google credentials.
    // Revocation checks additionally call Firebase Auth's backend and therefore require
    // runtime service-account credentials; enable that stricter check in production only.
    const decoded = await getAuth().verifyIdToken(match[1], isProduction);
    return { uid: decoded.uid, email: decoded.email };
  } catch (cause) {
    if (isRejectedSession(cause)) {
      throw Object.assign(
        new Error("Invalid or expired authentication token. Please sign in again."),
        { statusCode: 401 },
      );
    }
    console.error("[Firebase Auth] Token verification is temporarily unavailable.");
    throw Object.assign(
      new Error("Authentication service unavailable. Please try again."),
      { statusCode: 503 },
    );
  }
}

const windows = new Map<string, { count: number; resetAt: number }>();
let lastWindowSweep = 0;
const MAX_RATE_LIMIT_KEYS = 10000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 12;

export function enforceRateLimit(req: IncomingMessage): void {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (
    (Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(",")[0]
    )?.trim() ||
    req.socket.remoteAddress ||
    "unknown"
  ).slice(0, 128);
  const now = Date.now();
  if (now - lastWindowSweep >= 10000) {
    for (const [key, value] of windows)
      if (value.resetAt <= now) windows.delete(key);
    lastWindowSweep = now;
  }
  if (!windows.has(ip) && windows.size >= MAX_RATE_LIMIT_KEYS)
    throw Object.assign(
      new Error("The request limit is busy. Please retry in a minute."),
      { statusCode: 429 },
    );
  const current = windows.get(ip);

  if (!current || current.resetAt <= now) {
    windows.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return;
  }

  if (current.count >= RATE_LIMIT_MAX) {
    const error = new Error(
      "Too many blueprint requests. Please retry in a minute.",
    );
    (error as any).statusCode = 429;
    throw error;
  }

  current.count += 1;
}
