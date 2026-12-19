import { missingIds, validFiles, type DraftFile } from './files';

export const entries = ['index.html', 'styles.css', 'script.js'] as const;
export const read = (files: DraftFile[], name: string) => files.find((f) => f.name === name)?.content ?? '';
export const sensitive = (source: string) =>
  /-----BEGIN [^\n]*PRIVATE KEY|(?:api[_-]?key|password|secret|token)\s*[:=]\s*['"]?[\w./+-]{6}|github_pat_|gh[pousr]_[\w]{20}|sk-[\w-]{20}|AIza[\w-]{30}/i.test(
    source,
  );

export function check(files: DraftFile[]) {
  const issues: string[] = [];
  if (!validFiles(files)) issues.push('Check paths, duplicates and the 500 KB source limit.');
  if (!read(files, 'index.html').trim()) issues.push('Add content to index.html.');
  for (const id of missingIds(read(files, 'index.html'), read(files, 'script.js')))
    issues.push('Missing element #' + id);
  if (entries.some((name) => sensitive(read(files, name))))
    issues.push('Remove possible credentials from the site.');
  if (/<\/style/i.test(read(files, 'styles.css')) || /<\/script/i.test(read(files, 'script.js')))
    issues.push('Escape closing script or style tags inside source strings.');
  return issues;
}

export function mergeFiles(files: DraftFile[], patch: DraftFile[]) {
  if (!validFiles(patch) || patch.some((f) => !entries.some((name) => name === f.name)))
    throw Error('Invalid site files');
  const next = [...files];
  for (const f of patch) {
    const i = next.findIndex((x) => x.name === f.name);
    if (i === -1) next.push(f);
    else next[i] = f;
  }
  if (!validFiles(next)) throw Error('Invalid draft');
  return next;
}

export function proposal(answer: string, files: DraftFile[]) {
  // Some chat models surround one fenced JSON payload with explanation.
  // Reject incomplete and ambiguous responses instead of combining blocks.
  const fence = '```';
  const parts = answer.trim().startsWith('{') ? [answer] : answer.split(fence);
  if (parts.length !== 1 && parts.length !== 3) throw Error('Unexpected response blocks');
  const json = parts.length === 3 ? parts[1].trim().replace(/^json\s*/i, '') : answer.trim();
  const data = JSON.parse(json);
  if (!data || Array.isArray(data) || Object.keys(data).some((k) => !entries.some((n) => k === n)))
    throw Error('Unexpected file');
  const patch = entries
    .filter((n) => Object.hasOwn(data, n))
    .map((name) => ({ name, language: name.split('.')[1], content: data[name] }));
  return mergeFiles(files, patch);
}

// Lengths avoid delimiter collisions. No metadata from the project or other files ships.
const prefix =
  '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>';
const middle = '</style></head><body>';
const script = '<script>';
const end = '</script></body></html>';
export function bundle(files: DraftFile[]) {
  if (check(files).length) throw Error('Fix build issues before publishing.');
  const [html, css, js] = entries.map((name) => read(files, name));
  return (
    '<!--HeyTavo-v1 ' +
    [html.length, css.length, js.length].join(',') +
    '-->' +
    prefix +
    css +
    middle +
    html +
    script +
    js +
    end
  );
}

export function unpack(site: string) {
  const header = /^<!--HeyTavo-v1 (\d+),(\d+),(\d+)-->/.exec(site);
  if (!header) throw Error('Only Studio sites can be imported.');
  const [, h, c, j] = header.map(Number);
  let start = header[0].length + prefix.length;
  const css = site.slice(start, start + c);
  start += c + middle.length;
  const html = site.slice(start, start + h);
  start += h + script.length;
  const js = site.slice(start, start + j);
  const files = entries.map((name, i) => ({
    name,
    language: name.split('.')[1],
    content: [html, css, js][i],
  }));
  if (!validFiles(files) || bundle(files) !== site) throw Error('Remote site format changed.');
  return files;
}

export function preview(files: DraftFile[], nonce: string, id: string, inspect: boolean, tests = '') {
  const [html, css, js] = entries.map((name) => read(files, name));
  const bridge = [
    'const send=(kind,text)=>parent.postMessage({studio:' +
      JSON.stringify(id) +
      ',kind,text:String(text).slice(0,400)},"*");',
    'document.addEventListener("submit",e=>e.preventDefault(),true);',
    'window.addEventListener("error",e=>send("error",e.message));',
    'window.addEventListener("unhandledrejection",e=>send("error",e.reason));',
    'for(const level of ["log","warn","error"])console[level]=(...args)=>send(level,args.join(" "));',
    'window.addEventListener("load",()=>send(document.body.innerText.trim()||document.querySelector("canvas,svg,img")?"ready":"error","Render check · "+document.body.childElementCount+" body elements"));',
    tests
      ? 'window.addEventListener("load",async()=>{let count=0;const assert=(ok,label)=>{if(!ok)throw Error(label||"Assertion failed");count++};try{await (async()=>{\n' +
        tests.replace(/<\/script/gi, '<\\/script') +
        '\n})();send("log",count+" assertions passed")}catch(error){send("error",error.message)}});'
      : '',
    inspect
      ? 'document.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();send("pick",e.target.children.length?"":e.target.innerHTML)},true);'
      : '',
  ].join('\n');
  return (
    "<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; form-action 'none'; base-uri 'none'\"><style>" +
    css +
    '</style><body><script nonce="' +
    nonce +
    '">(()=>{' +
    bridge +
    '})();</script>' +
    html +
    '<script nonce="' +
    nonce +
    '">' +
    js.replace(/<\/script/gi, '<\\/script') +
    '</script></body>'
  );
}
