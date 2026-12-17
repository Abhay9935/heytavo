import { pathToFileURL } from "node:url";
export const productionFirebaseNames = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
  "VITE_RECAPTCHA_ENTERPRISE_SITE_KEY",
];
export function checkProductionFirebase(env) {
  const status = Object.fromEntries(
    productionFirebaseNames.map((name) => [
      name,
      typeof env[name] === "string" && !!env[name].trim()
        ? "configured"
        : "missing",
    ]),
  );
  const problems = productionFirebaseNames
    .filter((name) => status[name] === "missing")
    .map((name) => `${name} is missing`);
  if (env.VITE_FIREBASE_PROJECT_ID !== "devblueprint-ai-abk-1022")
    problems.push("Firebase project does not match the production project");
  const app = env.VITE_FIREBASE_APP_ID?.match(/^1:(\d+):web:[a-zA-Z0-9]+$/);
  if (!app || app[1] !== env.VITE_FIREBASE_MESSAGING_SENDER_ID)
    problems.push(
      "Firebase app ID and sender ID are not from the same project number",
    );
  const domain = env.VITE_FIREBASE_AUTH_DOMAIN || "";
  if (
    domain.endsWith(".firebaseapp.com") &&
    domain !== "devblueprint-ai-abk-1022.firebaseapp.com"
  )
    problems.push("Firebase authentication domain identifies another project");
  const workspace = env.VITE_WORKSPACE_API_ORIGIN?.trim();
  if (workspace) {
    try {
      const url = new URL(workspace);
      if (url.protocol !== "https:" || url.origin !== workspace)
        throw new Error();
    } catch {
      problems.push("VITE_WORKSPACE_API_ORIGIN must be a bare HTTPS origin");
    }
  }
  return { status, problems };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const result = checkProductionFirebase(process.env);
  // Names/status only. Never print configuration values, keys or credentials.
  console.log(JSON.stringify(result, null, 2));
  if (result.problems.length) process.exitCode = 1;
}
