export type DraftFile = { name: string; language: string; content: string };

export function validPath(name: string) {
  return (
    typeof name === 'string' &&
    name.length <= 96 &&
    name.split('/').every((part) => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part)) &&
    !/(?:^|\/)(?:node_modules|credentials|secrets?|id_rsa)(?:[./]|$)|\.(?:key|pem|env)$/i.test(name)
  );
}

export function validFiles(input: unknown): input is DraftFile[] {
  return (
    Array.isArray(input) &&
    input.length > 0 &&
    input.length <= 60 &&
    input.every(
      (file) =>
        file &&
        validPath(file.name) &&
        typeof file.content === 'string' &&
        typeof file.language === 'string' &&
        file.language.length < 40,
    ) &&
    new Set(input.map((file) => file.name)).size === input.length &&
    !input.some((file) => input.some((other) => file.name.startsWith(other.name + '/'))) &&
    JSON.stringify(input).length <= 500000
  );
}

export function missingIds(html: string, js: string) {
  const ids = new Set(Array.from(html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi), (m) => m[1]));
  return [
    ...new Set(
      Array.from(
        js.matchAll(/(?:getElementById\(\s*["']|querySelector\(\s*["']#)([\w-]+)["']/g),
        (m) => m[1],
      ),
    ),
  ].filter((id) => !ids.has(id));
}

// POSIX tar keeps the browser export dependency-free. Only relative regular
// files are accepted. Lengths and checksums use encoded bytes.
export function sourceArchive(files: DraftFile[]) {
  if (!validFiles(files)) throw new Error('Check file names and the 500 KB source limit.');
  const chunks: BlobPart[] = [];
  const encoder = new TextEncoder();
  for (const file of files) {
    const header = new Uint8Array(512);
    const put = (index: number, value: string) => header.set(encoder.encode(value), index);
    const bytes = encoder.encode(file.content);
    put(0, file.name);
    put(100, '0000600');
    put(108, '0000000');
    put(116, '0000000');
    put(124, bytes.length.toString(8).padStart(11, '0'));
    put(
      136,
      Math.floor(Date.now() / 1000)
        .toString(8)
        .padStart(11, '0'),
    );
    put(148, '        ');
    put(156, '0');
    put(257, 'ustar');
    put(263, '00');
    put(
      148,
      header
        .reduce((a, b) => a + b, 0)
        .toString(8)
        .padStart(6, '0') + '\0 ',
    );
    chunks.push(header, bytes, new Uint8Array((512 - (bytes.length % 512)) % 512));
  }
  return new Blob([...chunks, new Uint8Array(1024)], { type: 'application/x-tar' });
}

export function downloadSource(files: DraftFile[]) {
  const url = URL.createObjectURL(sourceArchive(files));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'heytavo-source.tar';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
