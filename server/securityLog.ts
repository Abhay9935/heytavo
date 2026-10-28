/** Never serialize SDK/request errors: they can contain URLs, headers or prompts. */
export function logServerFailure(event: string, error: unknown) {
  const candidate = error as {
    statusCode?: unknown;
    status?: unknown;
    name?: unknown;
  };
  const value = Number(candidate?.statusCode || candidate?.status);
  const status =
    Number.isInteger(value) && value >= 400 && value <= 599 ? value : 500;
  const name = [
    "Error",
    "TypeError",
    "AbortError",
    "TimeoutError",
    "FirebaseError",
  ].includes(String(candidate?.name))
    ? String(candidate.name)
    : "UpstreamError";
  console.warn("[DevMentor server]", { event, status, type: name });
}
