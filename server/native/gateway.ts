/** Standalone gateway: verifies Firebase identity and delegates compilation to
 * Judge0. No compiler or learner executable is installed/run in this service. */
import "dotenv/config";
import { createServer, type IncomingMessage } from "node:http";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { enforceUserRateLimit } from '../rateLimit';
import { authFailure } from '../authFailure';
import { handleCodeExecutionRequest } from "../codeExecutionHandler.ts";
import { handlePracticeIntegration } from "../integrations/handler.ts";
import { readJudge0Config, validateJudge0Config } from "./judge0.ts";
const projectId = process.env.FIREBASE_PROJECT_ID || "";
if (!/^[a-z][a-z0-9-]{4,61}[a-z0-9]$/.test(projectId))
  throw new Error(
    "Set the Firebase project ID before starting the execution gateway.",
  );
if (process.env.FIREBASE_AUTH_EMULATOR_HOST)
  throw new Error(
    "The production execution gateway does not accept emulator authentication.",
  );
const identityApp =
  getApps().find((a) => a.name === "native-execution") ||
  initializeApp({ projectId }, "native-execution");
const origins = (
  process.env.ALLOWED_ORIGINS || "https://devblueprint-ai-abk-1022.web.app"
)
  .split(",")
  .map((s) => s.trim());
for (const origin of origins) {
  const url = new URL(origin);
  if (url.protocol !== "https:" || url.origin !== origin)
    throw new Error("Execution origins must be exact HTTPS origins.");
}
const provider = readJudge0Config();
if (provider) validateJudge0Config(provider);
async function authenticate(req: IncomingMessage) {
  const token = (req.headers.authorization || "").match(
    /^Bearer ([^\s,]+)$/i,
  )?.[1];
  if (!token)
    throw Object.assign(new Error("Sign in before executing code."), {
      statusCode: 401,
    });
  try {
    // Signature/issuer/audience/expiry plus production revocation checks.
    // Production needs an attached runtime identity with Firebase Auth access;
    // no private key is distributed to the browser or execution provider.
    const decoded = await getAuth(identityApp).verifyIdToken(token, process.env.NODE_ENV === 'production');
    await enforceUserRateLimit(decoded.uid, req.url || '/api');
    return { uid: decoded.uid };
  } catch (error) {
    if ([429, 503].includes((error as {statusCode?:number})?.statusCode || 0)) throw error;
    throw authFailure(error);
  }
}
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const origin = req.headers.origin;
  if (origin && !origins.includes(origin)) {
    res.writeHead(403);
    res.end(
      JSON.stringify({
        error: "This website is not an allowed execution origin.",
      }),
    );
    return;
  }
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type",
    );
    res.setHeader("Access-Control-Max-Age", "600");
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.url === "/health" && req.method === "GET") {
    res.end(
      JSON.stringify({
        service: "DevMentor execution gateway",
        runnerConfigured: Boolean(provider),
      }),
    );
    return;
  }
  if (req.url?.startsWith("/api/integrations/")) {
    try { await handlePracticeIntegration(req, res, {authenticate}); }
    catch { if (!res.writableEnded) { res.writeHead(500); res.end(JSON.stringify({error:'Integration service unavailable.'})); } }
    return;
  }
  if (req.url?.split("?")[0] !== "/api/code-execution") {
    res.writeHead(404);
    res.end(JSON.stringify({ error: "Route not found." }));
    return;
  }
  try {
    await handleCodeExecutionRequest(req, res, { authenticate });
  } catch {
    if (!res.writableEnded) {
      res.writeHead(500);
      res.end(
        JSON.stringify({
          error: "Execution service unavailable. Your code has been preserved.",
        }),
      );
    }
  }
});
server.requestTimeout = 65000;
server.headersTimeout = 10000;
server.maxRequestsPerSocket = 100;
const port = Number(process.env.PORT || 8080);
server.listen(port, "0.0.0.0", () =>
  console.log(`DevMentor execution gateway listening on port ${port}.`),
);
