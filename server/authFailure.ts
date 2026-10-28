export function authFailure(cause: unknown) {
  const code = String((cause as { code?: unknown })?.code || "");
  const unavailable = [
    "app/invalid-credential",
    "app/network-error",
    "app/network-timeout",
    "auth/insufficient-permission",
    "auth/internal-error",
    "auth/network-request-failed",
  ].includes(code);
  return Object.assign(
    new Error(
      unavailable
        ? "Authentication verification is temporarily unavailable. Please retry later."
        : "Invalid or expired authentication token. Please sign in again.",
    ),
    { statusCode: unavailable ? 503 : 401 },
  );
}
