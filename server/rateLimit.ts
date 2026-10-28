import { createHash } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";

type Window = { count: number; resetAt: number };
const fault = () =>
  Object.assign(new Error("Too many requests. Please retry in a minute."), {
    statusCode: 429,
  });

export function createWindowLimiter(maxKeys = 10000) {
  const windows = new Map<string, Window>();
  let lastSweep = 0;
  return (key: string, maximum: number, now = Date.now()) => {
    if (now - lastSweep >= 10000) {
      for (const [id, value] of windows)
        if (value.resetAt <= now) windows.delete(id);
      lastSweep = now;
    }
    const current = windows.get(key);
    if (current && current.resetAt > now) {
      if (current.count >= maximum) throw fault();
      current.count++;
      return;
    }
    if (!current && windows.size >= maxKeys) throw fault();
    windows.set(key, { count: 1, resetAt: now + 60000 });
  };
}

const userLimit = createWindowLimiter();
export function rateLimitScope(route: string) {
  const path = route.split("?")[0].toLowerCase().replace(/\/+$/, "");
  if (path.startsWith("/api/integrations/")) return "integrations";
  return [
    "/api/generate-blueprint",
    "/api/project-assistant",
    "/api/repository-audit",
    "/api/code-execution",
    "/api/notifications/project-created",
    "/api/notifications/sync-achievements",
  ].includes(path)
    ? path
    : "/api/other";
}
export async function enforceUserRateLimit(uid: string, route: string) {
  // Express aliases must not create independent buckets or unbounded documents.
  const scope = rateLimitScope(route);
  const maximum =
    scope === "integrations" ? 30 : scope === "/api/code-execution" ? 8 : 12;
  const key = createHash("sha256").update(`${scope}:${uid}`).digest("hex");
  const backend =
    process.env.RATE_LIMIT_BACKEND ||
    (process.env.NODE_ENV === "production" &&
    (process.env.K_SERVICE || process.env.FUNCTION_TARGET)
      ? "firestore"
      : "memory");
  if (backend === "memory") return userLimit(key, maximum);
  if (backend !== "firestore")
    throw Object.assign(new Error("Request quotas are unavailable."), {
      statusCode: 503,
    });
  try {
    const db = getFirestore();
    const ref = db.collection("_serverRateLimits").doc(key);
    await db.runTransaction(async (transaction) => {
      const now = Date.now();
      const snap = await transaction.get(ref);
      const data = snap.data() as Window | undefined;
      const current =
        data && data.resetAt > now ? data : { count: 0, resetAt: now + 60000 };
      if (current.count >= maximum) throw fault();
      transaction.set(ref, {
        count: current.count + 1,
        resetAt: current.resetAt,
        expiresAt: new Date(current.resetAt + 3600000),
      });
    });
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 429) throw error;
    // Fail closed. Do not silently switch to per-instance memory in a scaled deployment.
    throw Object.assign(
      new Error("Request quotas are temporarily unavailable."),
      { statusCode: 503 },
    );
  }
}
