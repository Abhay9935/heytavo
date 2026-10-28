import type { IncomingMessage, ServerResponse } from "node:http";
import { enforceRateLimit, verifyFirebaseRequest } from "../security";
import { createGitHubIntegration, IntegrationFault } from "./github";
import { createCodeforcesIntegration } from "./codeforces";
const github = createGitHubIntegration(),
  codeforces = createCodeforcesIntegration();
const windows = new Map<string, { until: number; count: number }>();
export async function handlePracticeIntegration(
  req: IncomingMessage,
  res: ServerResponse,
  options: {
    authenticate?: typeof verifyFirebaseRequest;
    github?: ReturnType<typeof createGitHubIntegration>;
    codeforces?: ReturnType<typeof createCodeforcesIntegration>;
  } = {},
) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  const send = (status: number, data: unknown) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  try {
    enforceRateLimit(req);
    const path = new URL(req.url || "/", "https://gateway.invalid");
    const gh = options.github || github,
      cf = options.codeforces || codeforces;
    if (
      path.pathname === "/api/integrations/github/callback" &&
      req.method === "GET"
    ) {
      const redirect = await gh.callback(
        path.searchParams.get("state") || "",
        path.searchParams.get("code") || "",
      );
      res.statusCode = 302;
      res.setHeader("Location", redirect);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      send(405, { error: "Use POST." });
      return;
    }
    const actor = await (options.authenticate || verifyFirebaseRequest)(req);
    if (!actor)
      throw new IntegrationFault("Sign in before using integrations.", 401);
    const now = Date.now();
    for (const [k, v] of windows) if (v.until < now) windows.delete(k);
    if (!windows.has(actor.uid) && windows.size >= 10000) throw new IntegrationFault('Integration request capacity reached. Retry later.', 429);
    const window = windows.get(actor.uid) || { until: now + 60000, count: 0 };
    if (window.count++ >= 30)
      throw new IntegrationFault(
        "Too many integration requests. Try again in a minute.",
        429,
      );
    windows.set(actor.uid, window);
    let bytes = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      bytes += Buffer.byteLength(chunk);
      if (bytes > 100000)
        throw new IntegrationFault("Integration payload too large.", 413);
      chunks.push(Buffer.from(chunk));
    }
    let body: any;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw new Error();
    } catch {
      throw new IntegrationFault("Malformed integration request.");
    }
    const uid = actor.uid;
    switch (path.pathname) {
      case "/api/integrations/github/status":
        send(200, gh.status(uid));
        break;
      case "/api/integrations/github/connect":
        send(200, gh.connect(uid, body.returnUrl));
        break;
      case "/api/integrations/github/disconnect":
        send(200, await gh.disconnect(uid));
        break;
      case "/api/integrations/github/repositories":
        send(200, await gh.repositories(uid));
        break;
      case "/api/integrations/github/branches":
        send(200, await gh.branches(uid, body.repository));
        break;
      case "/api/integrations/github/preview":
        send(200, await gh.preview(uid, body));
        break;
      case "/api/integrations/github/push":
        send(200, await gh.push(uid, body));
        break;
      case "/api/integrations/codeforces/profile":
        send(200, await cf.profile(body.handle));
        break;
      case "/api/integrations/codeforces/problem":
        send(200, await cf.problem(body.mapping));
        break;
      case "/api/integrations/codeforces/submissions":
        send(200, {
          submissions: await cf.submissions(body.handle),
          supportsSubmission: false,
        });
        break;
      default:
        send(404, { error: "Integration route not found." });
    }
  } catch (error) {
    if (error instanceof IntegrationFault)
      send(error.status, {
        error: error.message,
        ...(error.reason ? { reason: error.reason } : {}),
      });
    else if ([429, 503].includes((error as any)?.statusCode)) send((error as any).statusCode, {error: 'Request quota unavailable or exceeded. Retry later.'});
    else if ((error as any)?.statusCode === 401)
      send(401, { error: "Your sign-in expired. Sign in again." });
    else
      send(502, {
        error:
          "The integration is unavailable. Your source is preserved. Check the connection and try again.",
      });
  }
}
