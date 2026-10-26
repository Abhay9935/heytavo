/**
 * Firebase Client Configuration
 * Reads only real Vite environment configuration. If configuration is missing,
 * Firebase stays disabled instead of initializing a fake/demo project.
 */
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from "firebase/app-check";

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId &&
  firebaseConfig.apiKey !== "MY_FIREBASE_API_KEY" &&
  firebaseConfig.apiKey !== "YOUR_API_KEY",
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let appCheck: AppCheck | null = null;
export const isAppCheckConfigured = Boolean(
  import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY?.trim(),
);

if (isFirebaseConfigured) {
  app = getApps().some((candidate) => candidate.name === "[DEFAULT]")
    ? getApp()
    : initializeApp(firebaseConfig);

  const appCheckSiteKey = (
    import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || ""
  ).trim();
  const appCheckDebugToken = import.meta.env.DEV
    ? import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN
    : "";
  if (appCheckSiteKey && typeof window !== "undefined") {
    if (appCheckDebugToken) {
      (
        globalThis as typeof globalThis & {
          FIREBASE_APPCHECK_DEBUG_TOKEN?: string;
        }
      ).FIREBASE_APPCHECK_DEBUG_TOKEN = appCheckDebugToken;
    }
    // The SDK returns the existing instance for the same app/provider options.
    try {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    } catch {
      // Verification fails closed for AI; Auth and saved projects remain usable.
      appCheck = null;
    }
  }

  auth = getAuth(app);
  db = getFirestore(app);
} else {
  console.warn(
    "[DevMentor Firebase] Firebase is not configured. Sign-in and cloud persistence remain disabled until real VITE_FIREBASE_* values are provided.",
  );
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export { app, auth, db, appCheck };
