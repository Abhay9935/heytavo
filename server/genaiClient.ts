import { GoogleGenAI } from '@google/genai';

function firebaseConfigProjectId(): string {
  try {
    return JSON.parse(process.env.FIREBASE_CONFIG || '{}')?.projectId || '';
  } catch {
    return '';
  }
}

export function runtimeProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    firebaseConfigProjectId() ||
    ''
  );
}

export function isManagedGoogleRuntime(): boolean {
  return Boolean(
    process.env.K_SERVICE ||
    process.env.FUNCTION_TARGET ||
    process.env.FIREBASE_CONFIG ||
    process.env.GAE_SERVICE
  );
}

export function createGenAIClient(): { client: GoogleGenAI; provider: 'gemini-api' | 'vertex-ai' } | null {
  const apiKey = process.env.MENTOR_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (apiKey) {
    return { client: new GoogleGenAI({ apiKey }), provider: 'gemini-api' };
  }

  const project = runtimeProjectId();
  if (isManagedGoogleRuntime() && project) {
    return {
      client: new GoogleGenAI({
        vertexai: true,
        project,
        location: process.env.GOOGLE_CLOUD_LOCATION || 'global',
      }),
      provider: 'vertex-ai',
    };
  }

  return null;
}
