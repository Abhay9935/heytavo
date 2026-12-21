import type { DraftFile } from '../files';

export type Target = {
  tag: string;
  id: string;
  label: string;
  classes: string[];
  ordinal: number;
  handler?: number;
  form: string;
  action: 'click' | 'fill';
};
export type Step = { index: number; label: string };
export type Run = { steps: Step[]; expected: string; offline: boolean; persona: string };
export function isTarget(t: unknown): t is Target {
  if (!t || typeof t !== 'object') return false;
  const item = t as Target;
  return (
    [item.tag, item.id, item.label, item.form].every((v) => typeof v === 'string' && v.length <= 128) &&
    /^[a-z][a-z0-9-]*$/i.test(item.tag) &&
    Number.isSafeInteger(item.ordinal) &&
    item.ordinal >= 0 &&
    (item.handler === undefined || (Number.isSafeInteger(item.handler) && item.handler > 0)) &&
    (item.action === 'click' || item.action === 'fill') &&
    Array.isArray(item.classes) &&
    item.classes.length <= 8 &&
    item.classes.every((c) => typeof c === 'string' && c.length <= 64)
  );
}
export function parseSteps(answer: string, targets: Target[]): Step[] {
  const data = JSON.parse(
    answer
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, ''),
  );
  if (
    !Array.isArray(data) ||
    !data.length ||
    data.length > 8 ||
    !data.every((i) => Number.isInteger(i) && i >= 0 && i < targets.length) ||
    !data.some((i) => targets[i].action === 'click')
  )
    throw Error('Invalid steps');
  return data.map((index) => ({ index, label: targets[index].label }));
}

export function source(files: DraftFile[], name: string) {
  return files.find((f) => f.name === name)?.content || '';
}

export type Hit = { name: string; line: number; snippet: string; kind: string };
export function trace(files: DraftFile[], target: Target, routes: string[] = []) {
  const hits: Hit[] = [];
  const references = [target.id, target.form, ...target.classes].filter(Boolean);
  function add(name: string, kind: string, match: (line: string) => boolean) {
    const lines = source(files, name).split('\n');
    const i = lines.findIndex(match);
    if (i !== -1) hits.push({ kind, name, line: i + 1, snippet: lines[i].trim().slice(0, 200) });
  }
  function selector(text: string, token: string) {
    let index = text.indexOf(token);
    while (index !== -1) {
      if (!/[\w-]/.test(text.charAt(index + token.length))) return true;
      index = text.indexOf(token, index + 1);
    }
    return false;
  }
  const hasId = (s: string) =>
    !!target.id &&
    (s.includes('"' + target.id + '"') || s.includes("'" + target.id + "'") || selector(s, '#' + target.id));
  const html = source(files, 'index.html');
  const tag = new RegExp('<' + target.tag + '(?=[\\s/>])[^>]*>', 'gi');
  const tags = Array.from(html.matchAll(tag));
  const found = target.id
    ? tags.find((m) =>
        m[0]
          .match(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
          ?.slice(1)
          .includes(target.id),
      )
    : tags[target.ordinal];
  if (found)
    hits.push({
      kind: 'Markup candidate',
      name: 'index.html',
      line: html.slice(0, found.index).split('\n').length,
      snippet: found[0].slice(0, 160),
    });
  const cssName = files.some((f) => f.name === 'styles.css') ? 'styles.css' : 'style.css';
  const css = source(files, cssName);
  const rule = [...css.matchAll(/([^{}]+)\{/g)].find((m) =>
    m[1]
      .split(',')
      .some(
        (s) =>
          s.trim() === target.tag ||
          target.classes.some((c) => selector(s, '.' + c)) ||
          (target.id && selector(s, '#' + target.id)),
      ),
  );
  if (rule)
    hits.push({
      kind: 'Style candidate',
      name: cssName,
      line: css.slice(0, rule.index! + rule[0].search(/\S/)).split('\n').length,
      snippet: rule[1].trim().slice(0, 160),
    });
  const jsName = files.some((f) => f.name === 'script.js') ? 'script.js' : 'app.js';
  if (target.handler) {
    const registration = source(files, jsName).split('\n')[target.handler - 1];
    if (registration)
      hits.push({
        kind: 'Observed listener registration',
        name: jsName,
        line: target.handler,
        snippet: registration.trim().slice(0, 200),
      });
  }
  if (!target.handler)
    add(
      jsName,
      'Script reference',
      (s) =>
        hasId(s) ||
        references.some(
          (ref) =>
            s.includes('"' + ref + '"') ||
            s.includes("'" + ref + "'") ||
            s.includes('".' + ref + '"') ||
            s.includes("'." + ref + "'"),
        ),
    );
  for (const file of files.filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f.name))) {
    add(
      file.name,
      'Related test',
      (s) =>
        hasId(s) ||
        (target.label.length >= 4 && s.includes(target.label)) ||
        routes.some((r) => s.includes(r.split(' ')[1])),
    );
  }
  return hits;
}

export function inboxLinks(target: Target, files: DraftFile[]) {
  const op =
    target.form ||
    ({ refresh: 'requests', logout: 'logout', items: 'decide' } as Record<string, string>)[target.id] ||
    (['Accept', 'Decline'].includes(target.label) ? 'decide' : '');
  const mapping: Record<string, [string, string, string]> = {
    submit: ['requests', 'Public · unique reference and validated message', 'submit'],
    login: ['staff', 'Password verification and a new staff session', 'login'],
    requests: ['requests', 'Active staff session required', 'requests'],
    decide: ['requests', 'Staff only · pending records only', 'decide'],
    reviewer: ['staff', 'Manager role required', 'reviewer'],
    logout: ['sessions', 'Ends the current session', 'logout'],
  };
  if (!Object.hasOwn(mapping, op)) return [];
  const [table, access, key] = mapping[op];
  const refs: [string, string, string][] = [
    [
      'app.js',
      'Browser handler',
      ['login', 'submit', 'reviewer'].includes(op) ? 'form.onsubmit' : "request('" + op + "'",
    ],
    ['records.mjs', (op === 'requests' ? 'GET' : 'POST') + ' /api/' + op, "action === '" + op + "'"],
    ['schema.sql', 'Table · ' + table, 'EXISTS ' + table + '('],
    ['records.test.mjs', 'Related test', "call('" + key + "'"],
  ];
  return refs.flatMap(([name, kind, needle]) => {
    const lines = source(files, name).split('\n'),
      i = lines.findIndex((l) => l.includes(needle));
    return i < 0
      ? []
      : [
          {
            name,
            kind,
            line: i + 1,
            snippet: lines[i].trim() + (name === 'records.mjs' ? ' · ' + access : ''),
          },
        ];
  });
}
