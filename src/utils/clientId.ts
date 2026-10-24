type BrowserCrypto = Pick<Crypto, 'getRandomValues'> & Partial<Pick<Crypto, 'randomUUID'>>;
let fallbackCounter = 0;

/**
 * Creates an RFC 4122 v4-style UUID without assuming randomUUID() exists.
 * randomUUID() can be unavailable on plain HTTP LAN origins even when
 * crypto.getRandomValues() is still exposed by the browser.
 */
export function createClientUuid(source: BrowserCrypto | undefined = globalThis.crypto): string {
  if (source && typeof source.randomUUID === 'function') {
    try {
      return source.randomUUID();
    } catch {
      // Fall through to getRandomValues for restricted/insecure browser contexts.
    }
  }

  const bytes = new Uint8Array(16);
  if (source && typeof source.getRandomValues === 'function') {
    source.getRandomValues(bytes);
  } else {
    // Last-resort deterministic uniqueness for environments without Web Crypto.
    // This is only a document identifier, never authentication or security material.
    fallbackCounter = (fallbackCounter + 1) >>> 0;
    let seed = BigInt(Date.now()) ^ BigInt(fallbackCounter) ^ BigInt(Math.floor((globalThis.performance?.now?.() || 0) * 1000));
    for (let index = 0; index < bytes.length; index += 1) {
      seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n);
      bytes[index] = Number((seed >> 24n) & 0xffn);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
}

export function createProjectId(): string {
  return `proj_${createClientUuid()}`;
}
