import { unpack } from './build';

export function github(repo: string, token: string) {
  if (!/^[\w-]+\/[\w-][\w.-]*$/.test(repo) || !token.trim())
    throw Error('Enter owner/repository and a scoped token.');
  async function api(path: string, method = 'GET', body?: object, optional = false) {
    const result = await fetch('https://api.github.com/repos/' + repo + path, {
      method,
      cache: 'no-store',
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(25000),
      headers: {
        Authorization: 'Bearer ' + token.trim(),
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (optional && result.status === 404) return null;
    if (!result.ok)
      throw Error(
        'GitHub ' +
          result.status +
          (result.status === 409 || result.status === 422
            ? ' · Pull the latest version and review changes.'
            : ' · Check repository visibility, main branch and token permissions.'),
      );
    return result.json();
  }
  const file = '/contents/docs/index.html';
  async function pull() {
    const data = await api(file + '?ref=main');
    const source = new TextDecoder().decode(Uint8Array.from(atob(data.content), (ch) => ch.charCodeAt(0)));
    return { files: unpack(source), sha: String(data.sha) };
  }
  async function pages() {
    const data = await api('/pages', 'GET', undefined, true);
    if (
      data &&
      (data.source?.branch !== 'main' || data.source?.path !== '/docs' || data.build_type === 'workflow')
    )
      throw Error('Existing Pages configuration differs. Use a dedicated Studio repository.');
    return data;
  }
  async function publish(source: string, sha?: string) {
    unpack(source);
    const info = await api('');
    if (info.private || info.default_branch !== 'main')
      throw Error('Use a public repository initialized with a README on main.');
    const current = await pages();
    const docs = await api('/contents/docs?ref=main', 'GET', undefined, true);
    if (docs && (!Array.isArray(docs) || docs.some((f) => f.name !== 'index.html' || f.sha !== sha)))
      throw Error('Remote changes detected. Pull first or use a repository with no docs folder.');
    if (!docs && sha) throw Error('Remote site removed. Check GitHub before continuing.');
    const bytes = new TextEncoder().encode(source);
    const content = btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join(''));
    const commit = await api(file, 'PUT', {
      message: 'Publish HeyTavo Studio site',
      branch: 'main',
      sha,
      content,
    });
    try {
      if (!current) await api('/pages', 'POST', { source: { branch: 'main', path: '/docs' } });
      return { sha: commit.content.sha, enabled: true };
    } catch {
      return { sha: commit.content.sha, enabled: false };
    }
  }
  async function status() {
    const data = await pages();
    if (!data) return { message: 'Enable Pages on main /docs in GitHub Settings.' };
    const url = new URL(data.html_url);
    return {
      message: 'GitHub Pages · ' + (data.status || 'pending'),
      url: url.protocol === 'https:' ? url.href : undefined,
    };
  }
  return { pull, publish, status };
}
