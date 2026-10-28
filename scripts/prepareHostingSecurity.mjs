import { readFile, writeFile } from "node:fs/promises";
import { hostingHeaders } from "../security/headers.mjs";

const file = new URL("../firebase.json", import.meta.url);
const config = JSON.parse(await readFile(file, "utf8"));
config.hosting.headers = hostingHeaders({
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || undefined,
  executionUrl: process.env.VITE_CODE_EXECUTION_URL || "",
});
await writeFile(file, JSON.stringify(config, null, 2) + "\n");
console.log(
  "Firebase Hosting security headers prepared; service values are not logged.",
);
