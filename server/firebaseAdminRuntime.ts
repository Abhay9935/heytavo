const hasExplicitCredential = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
const isManagedGoogleRuntime = Boolean(
  process.env.K_SERVICE ||
  process.env.FUNCTION_TARGET ||
  process.env.FIREBASE_CONFIG ||
  process.env.GAE_SERVICE
);
const isFirestoreEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const localAdminOptIn = process.env.ENABLE_FIREBASE_ADMIN_LOCAL === 'true';

export function adminFirestoreAvailable(): boolean {
  return hasExplicitCredential || isManagedGoogleRuntime || isFirestoreEmulator || localAdminOptIn;
}

export function requireAdminFirestore(feature = 'This server feature'): void {
  if (adminFirestoreAvailable()) return;
  const error = new Error(
    `${feature} is unavailable in local development because Firebase Admin credentials are not configured. ` +
    'The rest of DevMentor remains available.'
  );
  (error as any).statusCode = 503;
  throw error;
}
