/** High-confidence credential formats only. Public Firebase web config is not a secret. */
export function containsCredentialMaterial(value: string): boolean {
  return (
    /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/.test(value) ||
    /\bgithub_pat_[A-Za-z0-9_]{30,}\b/.test(value) ||
    /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/.test(value) ||
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]{32,}?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(
      value,
    ) ||
    /\beyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/.test(
      value,
    ) ||
    /(?:GEMINI_API_KEY|GOOGLE_API_KEY)["'\s:=\\]+AIza[A-Za-z0-9_-]{30,}/.test(
      value,
    )
  );
}
