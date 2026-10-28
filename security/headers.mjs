// Shared by Firebase Hosting generation, Express and response regression tests.
const authHost = "devblueprint-ai-abk-1022.firebaseapp.com";

export function publicHttpsOrigin(value) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    url.hostname === "localhost" ||
    !/^[a-z0-9.-]+$/i.test(url.hostname) ||
    /^[\d.]+$/.test(url.hostname) ||
    /\.(?:local|internal|localhost)$/.test(url.hostname)
  ) {
    throw new Error("An exact public HTTPS service URL is required.");
  }
  return url.origin;
}

export function securityHeaders({
  authDomain = authHost,
  executionUrl = "",
  nonce = "",
  sandbox = false,
} = {}) {
  const auth = publicHttpsOrigin(`https://${authDomain}`);
  if (new URL(auth).hostname !== authDomain)
    throw new Error("Invalid Firebase auth domain.");
  const connect = [
    "'self'",
    "https://identitytoolkit.googleapis.com",
    "https://securetoken.googleapis.com",
    "https://firestore.googleapis.com",
    "https://firebaseinstallations.googleapis.com",
    "https://firebaseappcheck.googleapis.com",
    "https://content-firebaseappcheck.googleapis.com",
    "https://firebasevertexai.googleapis.com",
    "https://firebaseai.googleapis.com",
    "https://generativelanguage.googleapis.com",
    "https://www.google.com/recaptcha/",
    "https://recaptchaenterprise.googleapis.com",
    "https://api.github.com",
    auth,
  ];
  if (executionUrl) connect.push(publicHttpsOrigin(executionUrl));
  if (nonce && !/^[A-Za-z0-9+/=_-]{16,128}$/.test(nonce))
    throw new Error("Invalid CSP nonce.");
  const policy = sandbox
    ? [
        "default-src 'none'",
        "script-src 'self' blob:",
        "worker-src blob:",
        "style-src 'unsafe-inline'",
        "img-src data: blob:",
        "font-src 'none'",
        "connect-src 'none'",
        "frame-src 'none'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
        "sandbox allow-scripts",
      ]
    : [
        "default-src 'self'",
        `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ""} https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/`,
        "script-src-attr 'none'",
        "style-src 'self'",
        "style-src-attr 'unsafe-inline'",
        "font-src 'self'",
        "img-src 'self' data: blob: https://lh3.googleusercontent.com https://lh4.googleusercontent.com https://lh5.googleusercontent.com https://lh6.googleusercontent.com https://avatars.githubusercontent.com",
        `connect-src ${[...new Set(connect)].join(" ")}`,
        `frame-src 'self' ${auth} https://accounts.google.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/`,
        "worker-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ];
  return {
    "Content-Security-Policy": policy.join("; "),
    "X-Frame-Options": sandbox ? "SAMEORIGIN" : "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy":
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), browsing-topics=(), fullscreen=(self)",
    // Firebase signInWithPopup requires the opener relationship until OAuth returns.
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    // Opaque-origin sandbox frames may load only these public, secret-free scripts.
    "Cross-Origin-Resource-Policy": sandbox ? "cross-origin" : "same-origin",
  };
}

export function hostingHeaders(options = {}) {
  return [
    {
      source: "**",
      headers: Object.entries({
        ...securityHeaders(options),
        "Cache-Control": "no-cache, no-store, must-revalidate",
      }).map(([key, value]) => ({ key, value })),
    },
    {
      source: "/assets/**",
      headers: [
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    },
    {
      source: "/sandbox/**",
      headers: Object.entries(
        securityHeaders({ ...options, sandbox: true }),
      ).map(([key, value]) => ({ key, value })),
    },
  ];
}
