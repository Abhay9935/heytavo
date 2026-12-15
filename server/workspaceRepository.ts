import { github } from './integrations/handler';
import { IntegrationFault, validateGitHubTarget } from './integrations/github';
import type { RunConfiguration } from '../src/services/workspaceRuns';

export type WorkspaceEdit = { path: string; content: string };
const shaPattern = /^[a-f0-9]{40}$/;
const credential = /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|$)|\b(?:gh[pousr]_|github_pat_|sk-(?:proj-|ant-)?)\S{20,}|\bAIza[0-9A-Za-z_-]{35}\b/;
export const redactRunText = (text: string) => text.replace(new RegExp(credential.source, 'g'), '[credential removed]');
export function safePath(path: unknown): path is string {
  return typeof path === 'string' && path.length <= 200 &&
    path.split('/').every(part => /^[\w-][\w.-]*$/.test(part) && !/^(node_modules|vendor|dist)$/i.test(part)) &&
    !/(^|\/)(secret|credential|service[-_]?account)[^/]*\./i.test(path) &&
    /\.(?:[cm]?[jt]sx?|vue|svelte|py|rb|go|rs|java|kt|cs|php|sql|html|css|scss|json|rules|md|txt)$/i.test(path) &&
    !/(^|\/)(?:package(?:-lock)?\.json|tsconfig\.json)$/i.test(path);
}
export function parseConfiguration(value: any): RunConfiguration {
  const { repository, branch } = validateGitHubTarget({
    ...value, path: 'solutions/check.ts', message: 'Validate workspace repository',
  });
  const { paths, checkCommand } = value;
  if (!Array.isArray(paths) || paths.length < 1 || paths.length > 6 || !paths.every(safePath) ||
      new Set(paths).size !== paths.length || typeof checkCommand !== 'string' ||
      !checkCommand.trim() || checkCommand.length > 300 || /[\x00-\x1f]/.test(checkCommand) || credential.test(checkCommand))
    throw new IntegrationFault('Enter one to six unique source paths and a single-line check command.');
  if (paths.some(a => paths.some(b => b.startsWith(a + '/'))))
    throw new IntegrationFault('Source paths cannot overlap.');
  return { repository, branch, paths, checkCommand };
}
export function parseEdits(text: string, allowed: string[]): WorkspaceEdit[] {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g, ''));
  } catch {
    throw new IntegrationFault('The model did not provide a usable patch. Retry or choose another model.');
  }
  if (!decoded || typeof decoded !== 'object' || !('edits' in decoded) || !Array.isArray(decoded.edits) ||
      decoded.edits.length < 1 || decoded.edits.length > allowed.length)
    throw new IntegrationFault('The model did not propose any usable file changes.');
  const seen = new Set<string>();
  for (const edit of decoded.edits) {
    if (!edit || !allowed.includes(edit.path) || seen.has(edit.path) || typeof edit.content !== 'string' ||
        Buffer.byteLength(edit.content) > 12_000 || edit.content.includes('\0') || credential.test(edit.content))
      throw new IntegrationFault('The proposed patch exceeded its selected paths or contained unsafe content.');
    seen.add(edit.path);
  }
  return decoded.edits.map(({path, content}) => ({path, content}));
}
type Source = { path: string; content: string | null; mode: '100644' | '100755' };
export function createReviewDiff(sources: Source[], edits: WorkspaceEdit[]) {
  const diff = edits.flatMap(edit => {
    const source = sources.find(file => file.path === edit.path);
    if (!source || source.content === edit.content) return [];
    const lines = (value: string | null, prefix: string) => {
      if (!value) return [];
      const rows = value.replace(/\n$/, '').split('\n').map(line => prefix + line);
      if (!value.endsWith('\n')) rows.push('\\ No newline at end of file');
      return rows;
    };
    const count = (value: string | null) => value ? value.split('\n').length - Number(value.endsWith('\n')) : 0;
    const range = (n: number) => n ? `1,${n}` : '0,0';
    return [
      `diff --git a/${edit.path} b/${edit.path}`,
      ...(source.content === null ? ['new file mode 100644'] : []),
      `--- ${source.content === null ? '/dev/null' : 'a/' + edit.path}`,
      `+++ b/${edit.path}`,
      `@@ -${range(count(source.content))} +${range(count(edit.content))} @@`,
      ...lines(source.content, '-'), ...lines(edit.content, '+'),
    ];
  });
  return diff.length ? diff.join('\n') + '\n' : '';
}
export async function branchHead(uid: string, config: RunConfiguration) {
  await github.workspaceRepository(uid, config.repository);
  const result = await github.workspaceApi(uid, config.repository, '/git/ref/heads/' + encodeURIComponent(config.branch));
  const sha = result.data.object?.sha;
  if (!result.res.ok || !shaPattern.test(sha))
    throw new IntegrationFault('The selected GitHub branch could not be read.', 409);
  return sha as string;
}
export async function readSources(uid: string, config: RunConfiguration, sha: string, paths = config.paths): Promise<Source[]> {
  if (!shaPattern.test(sha)) throw new IntegrationFault('Invalid pinned repository commit.');
  const commit = await github.workspaceApi(uid, config.repository, '/git/commits/' + sha);
  if (!commit.res.ok || !shaPattern.test(commit.data.tree?.sha))
    throw new IntegrationFault('The pinned GitHub commit could not be read.', 409);
  const result = await github.workspaceApi(uid, config.repository, '/git/trees/' + commit.data.tree.sha + '?recursive=1');
  if (!result.res.ok || result.data.truncated || !Array.isArray(result.data.tree))
    throw new IntegrationFault('GitHub could not list all files for this repository snapshot.', 409);
  type TreeEntry = { path: string; type: string; mode: string; sha: string; size?: number };
  const tree = new Map<string, TreeEntry>((result.data.tree as TreeEntry[]).map(entry => [entry.path, entry]));
  return Promise.all(paths.map(async (path): Promise<Source> => {
    const file = tree.get(path);
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const parent = tree.get(parts.slice(0, i).join('/'));
      if (parent && parent.type !== 'tree')
        throw new IntegrationFault('Source paths cannot cross symbolic links, submodules, or files.');
    }
    if (!file) return { path, content: null, mode: '100644' };
    if (file.type !== 'blob' || !['100644','100755'].includes(file.mode) || !shaPattern.test(file.sha) || (file.size ?? 0) > 12_000)
      throw new IntegrationFault('Select regular UTF-8 source files no larger than 12 KB.');
    const blob = await github.workspaceApi(uid, config.repository, '/git/blobs/' + file.sha);
    if (!blob.res.ok || blob.data.encoding !== 'base64' || typeof blob.data.content !== 'string')
      throw new IntegrationFault('One of the selected files could not be read.');
    const bytes = Buffer.from(blob.data.content, 'base64');
    let content: string;
    try { content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
    catch { throw new IntegrationFault('Select UTF-8 source files.'); }
    if (bytes.length > 12_000 || content.includes('\0') || credential.test(content))
      throw new IntegrationFault('A selected file is too large or appears to contain sensitive data.');
    return { path, content, mode: file.mode as Source['mode'] };
  }));
}
export async function applyVerifiedEdits(uid: string, config: RunConfiguration, sha: string, edits: WorkspaceEdit[], runId: string, startedAt: number) {
  const head = await branchHead(uid, config);
  const readCommit = async (commitSha: string) => {
    const {res, data} = await github.workspaceApi(uid, config.repository, '/git/commits/' + commitSha);
    if (!res.ok || !shaPattern.test(data.tree?.sha)) throw new IntegrationFault('The GitHub commit could not be read.', 409);
    return data;
  };
  const message = 'Apply verified HeyTavo run ' + runId;
  if (head !== sha) {
    const current = await readCommit(head);
    if (current.message === message && current.parents?.[0]?.sha === sha) {
      const files = await readSources(uid, config, head, edits.map(edit => edit.path));
      if (edits.every(edit => files.some(file => file.path === edit.path && file.content === edit.content)))
        return head;
    }
    throw new IntegrationFault('The working branch advanced. Review the commit and use a new task for this branch state.', 409);
  }
  const [commit, sources] = await Promise.all([readCommit(sha), readSources(uid, config, sha, edits.map(edit => edit.path))]);
  const tree = await github.workspaceApi(uid, config.repository, '/git/trees', 'POST', {
    base_tree: commit.tree.sha,
    tree: edits.map(edit => ({
      path: edit.path, type: 'blob', content: edit.content, mode: sources.find(file => file.path === edit.path)?.mode ?? '100644',
    })),
  });
  if (!tree.res.ok || !shaPattern.test(tree.data.sha)) throw new IntegrationFault('GitHub rejected the reviewed file changes.', 409);
  const identity = { name: 'HeyTavo', email: 'heytavo@users.noreply.github.com', date: new Date(startedAt).toISOString() };
  const next = await github.workspaceApi(uid, config.repository, '/git/commits', 'POST', {
    message, tree: tree.data.sha, parents: [sha], author: identity, committer: identity,
  });
  if (!next.res.ok || !shaPattern.test(next.data.sha)) throw new IntegrationFault('GitHub did not create the approved commit.', 409);
  const ref = await github.workspaceApi(uid, config.repository, '/git/refs/heads/' + encodeURIComponent(config.branch), 'PATCH', { sha: next.data.sha, force: false });
  if (!ref.res.ok) throw new IntegrationFault('GitHub rejected the branch update. Check branch protection and whether the branch advanced.', 409);
  return next.data.sha as string;
}
