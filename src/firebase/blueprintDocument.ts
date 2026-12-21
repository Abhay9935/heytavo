import type { Blueprint } from '../types/blueprint';
import { sanitizeForFirestore } from './serialization';

// Reserve space for Firestore's document overhead, ownership fields and timestamps.
// Keep ordinary blueprints and all queryable metadata in their original format.
const documentBudget = 850_000;
const maxExpandedBytes = 16 * 1024 * 1024;
const prefix = 'heytavo:gzip:1:';
const utf8 = new TextEncoder();

export class BlueprintSizeError extends Error {
  constructor() {
    super('This blueprint is still too large to save. Your draft is safe. Shorten the longest descriptions and retry.');
  }
}

function needsEncoding(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== 'object') return false;
  if (depth >= 18) return true;
  if (Array.isArray(value)) return value.some(item => Array.isArray(item) || needsEncoding(item, depth + 1));
  return Object.entries(value).some(([key, item]) =>
    /^__.*__$/.test(key) || utf8.encode(key).length > 1500 || needsEncoding(item, depth + 1));
}

async function pack(bytes: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let i = 0; i < compressed.length; i += 8192) {
    binary += String.fromCharCode(...compressed.subarray(i, i + 8192));
  }
  return prefix + btoa(binary);
}

// Both the browser and the server-side task runner read the same documents.
// Only these fields may be decoded. Owner IDs and timestamps never use the codec.
const fields = [
  'promptGenerator', 'buildGuidance', 'geminiData', 'productPlan', 'roadmap',
  'frontend', 'backend', 'database', 'pages', 'overview', 'authentication',
  'uiux', 'tools', 'security', 'testing', 'deployment', 'featureWorkspace',
] as const;

export async function encodeBlueprint(blueprint: Blueprint) {
  const body: Record<string, unknown> = {};
  for (const key of fields) {
    const value = key === 'tools' ? blueprint.aiTools : blueprint[key];
    if (key === 'featureWorkspace' && value === undefined) continue;
    body[key] = sanitizeForFirestore(value ?? null);
  }
  const size = utf8.encode(JSON.stringify(body)).length;
  if (size > maxExpandedBytes) throw new BlueprintSizeError();
  let remaining = size;
  for (const [key, value] of Object.entries(body)) {
    const required = needsEncoding(value);
    if (!required && remaining <= documentBudget) continue;
    const bytes = utf8.encode(JSON.stringify(value));
    if (!required && bytes.length < 4096) continue;
    const encoded = await pack(bytes);
    body[key] = encoded;
    remaining += encoded.length + 2 - bytes.length;
  }
  if (remaining > documentBudget) throw new BlueprintSizeError();
  return body;
}

export async function decodeBlueprint(data: Record<string, any>) {
  const result = { ...data };
  let remaining = maxExpandedBytes;
  for (const key of fields) {
    const value = data[key];
    if (typeof value !== 'string' || !value.startsWith(prefix)) continue;
    const bytes = Uint8Array.from(atob(value.slice(prefix.length)), c => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const decoder = new TextDecoder();
    let json = '';
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      remaining -= chunk.value.byteLength;
      if (remaining < 0) {
        await reader.cancel();
        throw new BlueprintSizeError();
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    result[key] = JSON.parse(json + decoder.decode());
  }
  return result;
}
