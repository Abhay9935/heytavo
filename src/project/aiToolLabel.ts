// Google AI backend only. These models support the Gemini Developer API
// free tier on Spark. Keep requests explicit, with no paid overflow provider.
export const mentorModels = {
  'gemini-3.8-flash': 'Tavo AI Flow',
  'gemini-4-hydrogen': 'Tavo AI Atlas',
  'gemini-3.5-flash-lite': 'Tavo AI Swift',
} as const;

// Only apply to product-authored labels. Keep prompt text, URLs and provider IDs intact.
export function aiToolLabel(label: string): string {
  if (label === 'HeyTavo') return 'Tavo AI';
  return label
    .replace(/\b(?:Gemini|Ta[bv]o AI|HeyTavo)[ -]3\.8[ -]Flash\b/gi, mentorModels['gemini-3.8-flash'])
    .replace(/\b(?:Gemini|Ta[bv]o AI|HeyTavo)[ -]4[ -]Hydrogen\b/gi, mentorModels['gemini-4-hydrogen'])
    .replace(/\b(?:Gemini|Ta[bv]o AI|HeyTavo)[ -]3\.5[ -]Flash[ -]Lite\b/gi, mentorModels['gemini-3.5-flash-lite'])
    .replace(/\bGemini Code Assist\b/gi, 'Google coding assistant')
    .replace(/\bGemini API\b/gi, 'Google AI API')
    .replace(/\b(?:Gemini|Ta[bv]o AI)\b/gi, 'Tavo AI');
}
