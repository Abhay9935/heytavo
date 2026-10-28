import type { RequestHandler } from "express";
import { publicHttpsOrigin } from "../security/headers.mjs";

const defaults =
  "https://devblueprint-ai-abk-1022.web.app,https://devblueprint-ai-abk-1022.firebaseapp.com";
export function apiCors(): RequestHandler {
  const allowed = (process.env.ALLOWED_ORIGINS || defaults)
    .split(",")
    .map((s) => s.trim());
  for (const origin of allowed)
    if (publicHttpsOrigin(origin) !== origin)
      throw new Error("Use exact API origins.");
  return (req, res, next) => {
    const origin = req.headers.origin;
    const localDevelopment =
      process.env.NODE_ENV !== "production" &&
      !!origin &&
      /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin);
    if (origin && !allowed.includes(origin) && !localDevelopment) {
      res
        .status(403)
        .json({
          success: false,
          error: "This website is not an allowed API origin.",
        });
      return;
    }
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.vary("Origin");
    }
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type",
      );
      res.status(204).end();
      return;
    }
    next();
  };
}
