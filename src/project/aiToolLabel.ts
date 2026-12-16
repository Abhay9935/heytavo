// Only apply to product-authored labels. Keep prompt text, URLs and provider IDs intact.
export function aiToolLabel(label: string): string {
  if (label === 'HeyTavo') return 'Tavo AI';
  return label
    .replace(/\bGemini Code Assist\b/gi, 'Google coding assistant')
    .replace(/\bGemini API\b/gi, 'Google AI API')
    .replace(/\bGemini\b/gi, 'Tavo AI');
}
