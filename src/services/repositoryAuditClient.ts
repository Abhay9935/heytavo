import type { Finding, Report, Severity } from '../utils/repositoryStorage';

const API_VERSION = '2022-11-28';
const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': API_VERSION };
const MAX_TREE_FILES = 5000;
const MAX_SAMPLE_FILES = 30;
const FILE_REQUEST_CONCURRENCY = 6;
const SCAN_TIMEOUT_MS = 20_000;

export class RepositoryScanError extends Error {}

function parseGitHubUrl(value: string) {
  try {
    const url = new URL(value.trim());
    if (!['github.com', 'www.github.com'].includes(url.hostname)) return null;
    const [owner, rawRepo] = url.pathname.split('/').filter(Boolean);
    if (!owner || !rawRepo) return null;
    return { owner, repo: rawRepo.replace(/\.git$/, '') };
  } catch { return null; }
}

function isRateLimited(response: Response) {
  return response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
}

async function ghJson(path: string, signal: AbortSignal) {
  const response = await fetch(`https://api.github.com${path}`, { headers, signal });
  if (!response.ok) {
    if (isRateLimited(response)) throw new RepositoryScanError('GitHub’s public API rate limit was reached. Try again later.');
    if (response.status === 404) throw new RepositoryScanError('GitHub could not find a public repository at this URL.');
    throw new RepositoryScanError('GitHub did not return repository details. Try again.');
  }
  return response.json();
}

async function ghRaw(repoPath: string, filePath: string, ref: string, signal: AbortSignal) {
  const response = await fetch(`https://api.github.com${repoPath}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref)}`, {
    headers: { ...headers, Accept: 'application/vnd.github.raw+json' },
    signal,
  });
  if (isRateLimited(response)) throw new RepositoryScanError('GitHub’s public API rate limit interrupted the scan. Try again later.');
  if (!response.ok) throw new RepositoryScanError('GitHub could not return all the selected files. Try the scan again.');
  return response.text();
}

const score = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const lineOf = (text: string, index: number) => text.slice(0, Math.max(0, index)).split('\n').length;

async function readSourceSample(repoPath: string, signal?: AbortSignal) {
  const controller = new AbortController();
  const deadline = AbortSignal.timeout(SCAN_TIMEOUT_MS);
  const requestSignal = AbortSignal.any(signal ? [controller.signal, deadline, signal] : [controller.signal, deadline]);
  try {
    const meta = await ghJson(repoPath, requestSignal);
    if (meta.private) throw new RepositoryScanError('The scanner supports public GitHub repositories.');
    if (typeof meta.default_branch !== 'string' || !meta.default_branch) throw new RepositoryScanError('GitHub did not report a default branch. Try again.');
    const tree = await ghJson(`${repoPath}/git/trees/${encodeURIComponent(meta.default_branch)}?recursive=1`, requestSignal);
    if (!Array.isArray(tree.tree)) throw new RepositoryScanError('GitHub did not return a readable file list. Try again.');
    const treeEntries: { type?: string; path?: string; size?: number }[] = tree.tree;
    const files = treeEntries.filter((entry): entry is { path: string; size?: number } =>
      entry?.type === 'blob' && typeof entry.path === 'string');
    const entries = files.slice(0, MAX_TREE_FILES);
    const paths = entries.map(entry => entry.path);
    const treeTruncated = Boolean(tree.truncated) || files.length > MAX_TREE_FILES;
    const importantNames = new Set(['package.json','firebase.json','firestore.rules','.gitignore','vite.config.ts','vite.config.js','next.config.js','next.config.mjs','tsconfig.json','vercel.json','dockerfile','requirements.txt','pyproject.toml','readme.md']);
    const selected = entries
      .filter(({ path }) => importantNames.has(path.split('/').pop()?.toLowerCase() || '') || /(^|\/)(server|api|src)\/.*\.(ts|tsx|js|jsx)$/.test(path))
      .filter(({ size }) => (size ?? 0) <= 180_000)
      .slice(0, MAX_SAMPLE_FILES);
    const contents = new Map<string, string>();
    for (let i = 0; i < selected.length; i += FILE_REQUEST_CONCURRENCY) {
      const batch = selected.slice(i, i + FILE_REQUEST_CONCURRENCY);
      const results = await Promise.all(batch.map(async ({ path }) => [path, await ghRaw(repoPath, path, meta.default_branch, requestSignal)] as const));
      for (const [path, content] of results) contents.set(path, content);
    }
    return { meta, paths, treeTruncated, contents };
  } catch (error) {
    if (deadline.aborted) throw new RepositoryScanError('The repository scan timed out. Try again.');
    throw error;
  } finally {
    controller.abort();
  }
}

export async function scanPublicGitHubRepository(repositoryUrl: string, signal?: AbortSignal): Promise<Report> {
  const parsed = parseGitHubUrl(repositoryUrl);
  if (!parsed) throw new RepositoryScanError('Enter a valid public GitHub repository URL, for example https://github.com/owner/repo.');
  const repoPath = `/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
  const { meta, paths, treeTruncated, contents } = await readSourceSample(repoPath, signal);
  const basenames = new Set(paths.map(path => path.split('/').pop()?.toLowerCase()));

  const findings: Finding[] = [];
  const add = (finding: Omit<Finding, 'id'>) => findings.push({ id: `finding-${findings.length + 1}`, ...finding });

  paths.filter((path: string) => /(^|\/)\.env($|\.)|credentials?\.json$|service[-_]?account.*\.json$/i.test(path)).slice(0, 8).forEach((path: string) => add({ category:'Security', severity:'High', title:'Sensitive environment or credential file is tracked', path, problem:'A file name commonly used for secrets appears in the repository tree.', impact:'Secrets committed to Git can remain in history after the latest file is deleted.', recommendation:'Verify the file contains no secrets, ignore sensitive variants, rotate exposed credentials, and review Git history.', effort:'Medium' }));

  const secretPatterns: Array<[RegExp, string, Severity]> = [
    [/AIza[0-9A-Za-z_-]{30,}/g, 'Possible Google API key', 'Critical'],
    [/gh[pousr]_[A-Za-z0-9_]{20,}/g, 'Possible GitHub token', 'Critical'],
    [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, 'Private key material', 'Critical'],
    [/sk-[A-Za-z0-9_-]{24,}/g, 'Possible API secret', 'High'],
  ];
  for (const [path, text] of contents) {
    for (const [regex, title, severity] of secretPatterns) {
      regex.lastIndex = 0;
      const match = regex.exec(text);
      if (match) add({ category:'Security', severity, title, path, line:lineOf(text, match.index), problem:'A value matching a secret pattern was detected. The value is intentionally not displayed.', impact:'A leaked credential can allow unauthorized access or unexpected cost.', recommendation:'Rotate the credential, move it to protected configuration, and remove it from Git history.', effort:'Medium' });
    }
    if (path.endsWith('firestore.rules') && /allow\s+(?:read|write|create|update|delete|read,\s*write)[^;]*:\s*if\s+true\s*;/i.test(text)) add({ category:'Security', severity:'Critical', title:'Broad Firestore access rule', path, problem:'A Firestore rule appears to allow access with `if true`.', impact:'Unauthorized users may be able to read or modify data.', recommendation:'Replace broad access with authenticated owner/role checks and test rules before deployment.', effort:'Medium' });
    if (/Access-Control-Allow-Origin[^\n]*\*/i.test(text) || /origin\s*:\s*['"]\*['"]/i.test(text)) add({ category:'Security', severity:'Medium', title:'Wildcard CORS configuration', path, problem:'The code appears to allow requests from any origin.', impact:'Untrusted browser origins may be able to call this endpoint.', recommendation:'Allow only required production origins and keep authorization server-side.', effort:'Small' });
  }

  const testFiles = paths.filter((path: string) => /(^|\/)(__tests__|tests?|specs?)\/|\.(test|spec)\.(ts|tsx|js|jsx|py)$/i.test(path));
  const workflowCount = paths.filter((path: string) => path.startsWith('.github/workflows/') && /\.ya?ml$/i.test(path)).length;
  if (!testFiles.length) add({ category:'Testing', severity:'Medium', title:'No test files detected', problem:'No conventional test file names were found.', impact:'Regressions may reach users unnoticed.', recommendation:'Add focused tests for core workflows, authentication, validation, and failure states.', effort:'Large' });
  if (!basenames.has('.gitignore')) add({ category:'Security', severity:'Medium', title:'.gitignore not detected', problem:'No .gitignore file was found.', impact:'Local secrets, logs, build output, or editor files can be committed accidentally.', recommendation:'Add a project-specific .gitignore covering environment files, logs, and build output.', effort:'Small' });
  if (!basenames.has('readme.md')) add({ category:'Maintainability', severity:'Low', title:'README not detected', problem:'No README was detected.', impact:'Setup and operating knowledge is harder to transfer.', recommendation:'Document setup, scripts, environment variable names, testing, and deployment.', effort:'Small' });
  if (!workflowCount) add({ category:'Deployment', severity:'Low', title:'No GitHub Actions workflow detected', problem:'No workflow was detected under .github/workflows.', impact:'Build/test checks may depend entirely on manual execution.', recommendation:'Consider CI that runs install, typecheck/lint, tests, and a production build.', effort:'Medium' });

  let packageJson: any = null;
  const packagePath = [...contents.keys()].find((path) => path.endsWith('package.json'));
  if (packagePath) {
    try { packageJson = JSON.parse(contents.get(packagePath) || '{}'); }
    catch { add({ category:'Code Quality', severity:'Medium', title:'package.json could not be parsed', path:packagePath, problem:'The package manifest is not valid JSON.', impact:'Dependency installation and scripts can fail.', recommendation:'Fix the JSON syntax and validate with npm.', effort:'Small' }); }
  }
  const dependencyCount = packageJson ? Object.keys({ ...(packageJson.dependencies || {}), ...(packageJson.devDependencies || {}) }).length : 0;
  if (dependencyCount > 55) add({ category:'Performance', severity:'Low', title:'Large dependency surface', path:packagePath, problem:`${dependencyCount} direct dependencies/devDependencies were detected.`, impact:'A large dependency surface can increase bundle size, update work, and supply-chain exposure.', recommendation:'Review whether every direct dependency is used and measure bundles before removing packages.', effort:'Medium' });
  if (packageJson && !packageJson.scripts?.test) add({ category:'Testing', severity:'Low', title:'No test script in package.json', path:packagePath, problem:'The package scripts do not expose a standard test command.', impact:'Contributors and CI have no obvious consistent test entry point.', recommendation:'Add a stable test script once a test runner is configured.', effort:'Small' });

  const scores = { security:90, codeQuality:82, performance:84, accessibility:74, testing:70, maintainability:84, seo:76, dependencies:80, deploymentReadiness:80 };
  for (const finding of findings) {
    const penalty = finding.severity === 'Critical' ? 22 : finding.severity === 'High' ? 14 : finding.severity === 'Medium' ? 8 : finding.severity === 'Low' ? 3 : 0;
    if (finding.category === 'Security') scores.security -= penalty;
    if (finding.category === 'Testing') scores.testing -= penalty;
    if (finding.category === 'Performance') scores.performance -= penalty;
    if (finding.category === 'Maintainability' || finding.category === 'Code Quality') { scores.maintainability -= Math.ceil(penalty / 2); scores.codeQuality -= penalty; }
    if (finding.category === 'Deployment') scores.deploymentReadiness -= penalty;
  }
  if (testFiles.length >= 5) scores.testing += 8;
  if (workflowCount) scores.deploymentReadiness += 6;
  if (basenames.has('.gitignore')) scores.security += 3;
  if (basenames.has('readme.md')) scores.maintainability += 3;
  Object.keys(scores).forEach((key) => { (scores as any)[key] = score((scores as any)[key]); });
  const overall = score(Object.values(scores).reduce((sum, value) => sum + value, 0) / Object.values(scores).length);
  const severityCounts: Record<Severity, number> = { Critical:0, High:0, Medium:0, Low:0, Informational:0 };
  findings.forEach((finding) => severityCounts[finding.severity]++);

  return {
    repository: { owner:parsed.owner, name:parsed.repo, url:meta.html_url, description:meta.description || undefined, defaultBranch:meta.default_branch, language:meta.language || undefined, stars:Number(meta.stargazers_count || 0), lastPush:String(meta.pushed_at || ''), fileCount:paths.length, truncated:treeTruncated },
    scores: { overall, ...scores }, severityCounts, findings,
    signals: { testFiles:testFiles.length, workflowCount, dependencyCount, hasGitignore:basenames.has('.gitignore'), hasReadme:basenames.has('readme.md') },
    limitations: [
      `The scanner read ${contents.size} selected source and configuration files. Scores reflect static signals from that sample.`,
      ...(treeTruncated ? ['The file tree was incomplete, so repository-wide counts and file checks may miss entries.'] : []),
      'This is static public-repository analysis limited to publicly available files.',
      'CodeQL, Dependabot, runtime performance, and vulnerability database checks require separate tooling.',
    ],
  };
}
