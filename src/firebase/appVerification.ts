import { getToken } from "firebase/app-check";
import { app, appCheck, isAppCheckConfigured } from "./config";
export async function verifyAppForAI(forceRefresh = false) {
  if (!app || !appCheck || !isAppCheckConfigured || appCheck.app !== app)
    throw Object.assign(
      new Error("App Check is not configured for the active Firebase web app."),
      {
        code: "appCheck/configuration-missing",
        verificationStage: "app-check-initialization",
      },
    );
  try {
    // Never log or return the token. Firebase AI Logic attaches it itself using
    // this same Firebase app, after the public SDK validates acquisition.
    const result = await getToken(appCheck, forceRefresh);
    if (!result.token)
      throw Object.assign(new Error("No valid App Check token was returned."), {
        code: "appCheck/token-unavailable",
      });
  } catch (cause) {
    const error =
      cause && typeof cause === "object" ? (cause as Record<string, any>) : {};
    const code =
      typeof error.code === "string" && /^appCheck\/[a-z-]+$/.test(error.code)
        ? error.code
        : "appCheck/token-unavailable";
    const status = Number(error.customData?.httpStatus);
    throw Object.assign(
      new Error(
        "Website verification did not produce a valid App Check token.",
      ),
      {
        code,
        verificationStage: "app-check-token",
        customData: {
          ...(Number.isInteger(status) && status >= 100 && status <= 599
            ? { httpStatus: status }
            : {}),
        },
      },
    );
  }
}
