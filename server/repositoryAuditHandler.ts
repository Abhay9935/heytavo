import { assertJsonObject } from './requestValidation.ts';
import type { IncomingMessage, ServerResponse } from 'http';
import { enforceRateLimit, verifyFirebaseRequest } from './security.ts';
import { createNotification } from './notificationService.ts';

const MAX_BODY_BYTES = 32 * 1024;
const API_VERSION = '2026-03-10';
const MAX_TREE_FILES = 5000;

class RepositorySourceReadError extends Error {}

type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational';
type Finding = { id: string; category: string; severity: Severity; title: string; path?: string; line?: number; problem: string; impact: string; recommendation: string; effort: 'Small' | 'Medium' | 'Large' };

async function readJson(req: IncomingMessage) {
  const chunks: Buffer[] = []; let total = 0;
  for await (const chunk of req) { const b = typeof chunk === 'string' ? Buffer.from(chunk) : chunk; total += b.length; if (total > MAX_BODY_BYTES) { const e: any = new Error('Request too large.'); e.statusCode = 413; throw e; } chunks.push(b); }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try { const value = JSON.parse(text); assertJsonObject(value); return value; }
  catch { const e: any = new Error('Malformed JSON payload in request body.'); e.statusCode = 400; throw e; }
}

function parseGitHubUrl(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') return null;
    const [owner, rawRepo] = url.pathname.split('/').filter(Boolean);
    if (!owner || !rawRepo) return null;
    return { owner, repo: rawRepo.replace(/\.git$/, '') };
  } catch { return null; }
}

function headers() {
  const h: Record<string,string> = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': API_VERSION, 'User-Agent': 'HeyTavo' };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function ghJson(path: string) {
  const response = await fetch(`https://api.github.com${path}`, { headers: headers(), signal: AbortSignal.timeout(10_000) });
  if (!response.ok) { const error: any = new Error(response.status === 404 ? 'Repository not found or not publicly accessible.' : `GitHub API request failed (${response.status}).`); error.statusCode = response.status === 404 ? 404 : 502; throw error; }
  return response.json();
}

async function ghRaw(owner: string, repo: string, filePath: string, ref: string) {
  const h = headers(); h.Accept = 'application/vnd.github.raw+json';
  const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref)}`, { headers: h, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new RepositorySourceReadError('GitHub could not return all the selected files. Try the scan again.');
  return response.text();
}

function lineOf(text: string, index: number) { return text.slice(0, Math.max(0,index)).split('\n').length; }
function score(n: number) { return Math.max(0, Math.min(100, Math.round(n))); }

export async function handleRepositoryAuditRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ success:false,error:'Method Not Allowed. Use POST.' })); return; }
  try {
    enforceRateLimit(req); const verifiedUser = await verifyFirebaseRequest(req); const body = await readJson(req);
    const parsed = parseGitHubUrl(String(body.repositoryUrl || ''));
    if (!parsed) { res.statusCode=400; res.end(JSON.stringify({success:false,error:'Enter a valid public GitHub repository URL, for example https://github.com/owner/repo.'})); return; }
    const meta: any = await ghJson(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`);
    if (meta.private) { res.statusCode=400; res.end(JSON.stringify({success:false,error:'Private repository OAuth is not connected yet. This scanner currently supports public GitHub repositories.'})); return; }
    const tree: any = await ghJson(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/git/trees/${encodeURIComponent(meta.default_branch)}?recursive=1`);
    if (!Array.isArray(tree.tree)) throw new RepositorySourceReadError('GitHub did not return a readable file list. Try again.');
    const listedFiles = tree.tree.filter((x:any)=>x.type==='blob');
    const entries = listedFiles.slice(0,MAX_TREE_FILES);
    const treeTruncated = Boolean(tree.truncated) || listedFiles.length > MAX_TREE_FILES;
    const paths = entries.map((x:any)=>String(x.path));
    const basenames = new Set(paths.map((p:string)=>p.split('/').pop()?.toLowerCase()));
    const importantNames = new Set(['package.json','firebase.json','firestore.rules','.gitignore','vite.config.ts','vite.config.js','next.config.js','next.config.mjs','tsconfig.json','vercel.json','dockerfile','requirements.txt','pyproject.toml']);
    const selected = paths.filter((p:string)=>importantNames.has(p.split('/').pop()?.toLowerCase() || '') || /(^|\/)(server|api|src)\/.*\.(ts|tsx|js|jsx)$/.test(p)).slice(0,32);
    const contents = new Map<string,string>();
    await Promise.all(selected.map(async (p:string)=>{ const item = entries.find((e:any)=>e.path===p); if ((item?.size || 0) <= 220000) contents.set(p, await ghRaw(parsed.owner,parsed.repo,p,meta.default_branch)); }));

    const findings: Finding[] = [];
    const add = (f: Omit<Finding,'id'>) => findings.push({ id:`finding-${findings.length+1}`,...f });
    const envPaths = paths.filter((p:string)=>/(^|\/)\.env($|\.|\/)|credentials?\.json$|service[-_]?account.*\.json$/i.test(p));
    envPaths.slice(0,8).forEach((p:string)=>add({category:'Security',severity:'High',title:'Sensitive environment or credential file is tracked',path:p,problem:'A file name commonly used for secrets appears in the repository tree.',impact:'Secrets committed to Git can remain in history even after the latest file is deleted.',recommendation:'Verify the file contains no secrets, add sensitive variants to .gitignore, rotate any exposed credential, and review Git history.',effort:'Medium'}));

    const secretPatterns: Array<[RegExp,string,Severity]> = [[/AIza[0-9A-Za-z_-]{30,}/g,'Possible Google API key','Critical'],[/gh[pousr]_[A-Za-z0-9_]{20,}/g,'Possible GitHub token','Critical'],[/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,'Private key material','Critical'],[/sk-[A-Za-z0-9_-]{24,}/g,'Possible API secret','High']];
    for (const [path,text] of contents) for (const [regex,title,severity] of secretPatterns) { regex.lastIndex=0; const match=regex.exec(text); if (match) add({category:'Security',severity,title,path,line:lineOf(text,match.index),problem:'A value matching a secret pattern was detected. The value is intentionally hidden.',impact:'A leaked credential can allow unauthorized API, repository, or cloud access.',recommendation:'Rotate the credential immediately, move it to a server-side secret/environment variable, and remove it from Git history using the provider-supported remediation workflow.',effort:'Medium'}); }

    for (const [path,text] of contents) {
      if (path.endsWith('firestore.rules') && /allow\s+(read|write|read,\s*write|read,\s*create|create,\s*update|update|delete)[^;]*:\s*if\s+true\s*;/i.test(text)) add({category:'Security',severity:'Critical',title:'Broad Firestore access rule',path,problem:'A Firestore rule appears to allow access with `if true`.',impact:'Unauthorized users may be able to read or modify data.',recommendation:'Replace broad access with authenticated owner/role checks and test rules with the Firebase emulator before deployment.',effort:'Medium'});
      if (/Access-Control-Allow-Origin[^\n]*\*/i.test(text) || /origin\s*:\s*['"]\*['"]/i.test(text)) add({category:'Security',severity:'Medium',title:'Wildcard CORS configuration',path,problem:'The code appears to allow requests from any origin.',impact:'Browser-based clients from untrusted origins may be able to call the endpoint.',recommendation:'Allow only the production origins that need browser access, and keep authentication/authorization server-side.',effort:'Small'});
    }

    const testFiles = paths.filter((p:string)=>/(^|\/)(__tests__|tests?|specs?)\/|\.(test|spec)\.(ts|tsx|js|jsx|py)$/i.test(p));
    if (!testFiles.length) add({category:'Testing',severity:'Medium',title:'No test files detected',problem:'The repository tree does not contain conventional test file names.',impact:'Regressions in authentication, APIs, validation, and security-critical flows may reach production unnoticed.',recommendation:'Add focused unit/integration tests for important behavior, then add end-to-end coverage for core user journeys.',effort:'Large'});
    if (!basenames.has('.gitignore')) add({category:'Security',severity:'Medium',title:'.gitignore not detected',problem:'No .gitignore file was found in the repository tree.',impact:'Build output, local environment files, logs, or editor files may be committed accidentally.',recommendation:'Add a project-specific .gitignore including environment files, build output, logs, and local tooling files.',effort:'Small'});
    if (!basenames.has('readme.md')) add({category:'Maintainability',severity:'Low',title:'README not detected',problem:'A root or nested README was not detected by the repository tree scan.',impact:'Setup, architecture, environment configuration, and deployment knowledge may be harder to transfer.',recommendation:'Add a README with setup, scripts, environment variable names (never values), architecture, testing, and deployment steps.',effort:'Small'});
    const workflowCount = paths.filter((p:string)=>p.startsWith('.github/workflows/') && /\.ya?ml$/i.test(p)).length;
    if (!workflowCount) add({category:'Deployment',severity:'Low',title:'No GitHub Actions workflow detected',problem:'No workflow was detected under .github/workflows.',impact:'Build/test checks may rely entirely on manual execution before merge or deployment.',recommendation:'Consider a CI workflow that runs install, lint/typecheck, tests, and production build.',effort:'Medium'});

    let packageJson: any = null;
    const packagePath = [...contents.keys()].find((p)=>p.endsWith('package.json'));
    if (packagePath) { try { packageJson = JSON.parse(contents.get(packagePath) || '{}'); } catch { add({category:'Code Quality',severity:'Medium',title:'package.json could not be parsed',path:packagePath,problem:'The package manifest is not valid JSON.',impact:'Dependency installation and scripts can fail.',recommendation:'Fix the JSON syntax and validate with npm before committing.',effort:'Small'}); } }
    const dependencyCount = packageJson ? Object.keys({...packageJson.dependencies,...packageJson.devDependencies}).length : 0;
    if (dependencyCount > 55) add({category:'Performance',severity:'Low',title:'Large dependency surface',path:packagePath,problem:`${dependencyCount} direct dependencies/devDependencies were detected.`,impact:'A large dependency surface can increase bundle size, update work, supply-chain exposure, and cold install time.',recommendation:'Review whether every direct dependency is still used. Measure bundles before removing packages.',effort:'Medium'});
    if (packageJson && !packageJson.scripts?.test) add({category:'Testing',severity:'Low',title:'No test script in package.json',path:packagePath,problem:'The package scripts do not expose a standard test command.',impact:'Contributors and CI have no obvious consistent test entry point.',recommendation:'Add a stable test script once a test runner is configured.',effort:'Small'});

    // Build implementation evidence from code/config files that were actually fetched.
    // This powers Architecture Spec vs Implementation without claiming a full semantic code scan.
    const detectedApiEndpoints = new Set<string>();
    const detectedRoutes = new Set<string>();
    const detectedFirestoreCollections = new Set<string>();
    let authDetected = false;
    let geminiDetected = false;
    let firestoreRulesDetected = false;
    let serverDetected = false;
    for (const [path,text] of contents) {
      const endpointPattern = /\b(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/gi;
      let endpointMatch: RegExpExecArray | null;
      while ((endpointMatch = endpointPattern.exec(text))) detectedApiEndpoints.add(`${endpointMatch[1].toUpperCase()} ${endpointMatch[2]}`);

      const jsxRoutePattern = /\bpath\s*=\s*['"]([^'"]+)['"]/g;
      let jsxRouteMatch: RegExpExecArray | null;
      while ((jsxRouteMatch = jsxRoutePattern.exec(text))) detectedRoutes.add(jsxRouteMatch[1]);
      const objectRoutePattern = /\bpath\s*:\s*['"]([^'"]+)['"]/g;
      let objectRouteMatch: RegExpExecArray | null;
      while ((objectRouteMatch = objectRoutePattern.exec(text))) detectedRoutes.add(objectRouteMatch[1]);

      const nextRouteMatch = path.match(/(?:^|\/)app\/(.+)\/page\.(?:tsx|jsx|ts|js)$/);
      if (nextRouteMatch) {
        const route = '/' + nextRouteMatch[1].split('/').filter((segment) => !/^\(.*\)$/.test(segment) && !segment.startsWith('@')).map((segment) => segment.replace(/^\[\.\.\.(.+)\]$/, '*$1').replace(/^\[(.+)\]$/, ':$1')).join('/');
        detectedRoutes.add(route === '/' ? '/' : route.replace(/\/+/g,'/'));
      }
      const pagesRouteMatch = path.match(/(?:^|\/)src\/pages\/(.+)\.(?:tsx|jsx|ts|js)$/);
      if (pagesRouteMatch) {
        const raw = pagesRouteMatch[1].replace(/\/index$/,'').replace(/^index$/,'');
        const route = '/' + raw.split('/').filter(Boolean).map((segment) => segment.replace(/^\[\.\.\.(.+)\]$/, '*$1').replace(/^\[(.+)\]$/, ':$1')).join('/');
        detectedRoutes.add(route === '/' ? '/' : route.replace(/\/+/g,'/'));
      }

      const collectionPattern = /\b(?:collection|doc)\s*\(\s*[^,]+,\s*['"`]([^'"`]+)['"`]/g;
      let collectionMatch: RegExpExecArray | null;
      while ((collectionMatch = collectionPattern.exec(text))) detectedFirestoreCollections.add(collectionMatch[1]);
      if (path.endsWith('firestore.rules')) {
        firestoreRulesDetected = true;
        const rulesCollectionPattern = /match\s+\/([A-Za-z0-9_-]+)\/\{/g;
        let rulesMatch: RegExpExecArray | null;
        while ((rulesMatch = rulesCollectionPattern.exec(text))) detectedFirestoreCollections.add(rulesMatch[1]);
      }
      if (/firebase\/auth|getAuth\s*\(|signInWith(?:Popup|Redirect)|verifyIdToken\s*\(/i.test(text)) authDetected = true;
      if (/@google\/genai|GoogleGenAI|generateContent\s*\(/i.test(text)) geminiDetected = true;
      if (/\bexpress\s*\(|from\s+['"]express['"]|createServer\s*\(/i.test(text)) serverDetected = true;
    }
    const dependencies = {...(packageJson?.dependencies || {}),...(packageJson?.devDependencies || {})};
    const frontendDetected = Boolean(dependencies.react || dependencies.next || paths.some((p:string)=>/src\/(App|main)\.(tsx|jsx)$/.test(p)));
    if (dependencies.express || dependencies['firebase-functions']) serverDetected = true;
    if (dependencies.firebase || dependencies['firebase-admin']) authDetected = authDetected || paths.some((p:string)=>/firebase|auth/i.test(p));
    if (dependencies['@google/genai']) geminiDetected = true;
    const implementationEvidence = {
      scannedFiles: [...contents.keys()],
      apiEndpoints: [...detectedApiEndpoints].sort(),
      routes: [...detectedRoutes].sort(),
      firestoreCollections: [...detectedFirestoreCollections].sort(),
      authDetected,
      geminiDetected,
      frontendDetected,
      serverDetected,
      firestoreRulesDetected,
    };

    let scores = { security:90, codeQuality:82, performance:84, accessibility:74, testing:70, maintainability:84, seo:76, dependencies:80, deploymentReadiness:80 };
    for (const f of findings) { const penalty = f.severity==='Critical'?22:f.severity==='High'?14:f.severity==='Medium'?8:f.severity==='Low'?3:0; if (f.category==='Security') scores.security-=penalty; if (f.category==='Testing') scores.testing-=penalty; if (f.category==='Performance') scores.performance-=penalty; if (f.category==='Maintainability'||f.category==='Code Quality') { scores.maintainability-=Math.ceil(penalty/2); scores.codeQuality-=penalty; } if (f.category==='Deployment') scores.deploymentReadiness-=penalty; }
    if (testFiles.length >= 5) scores.testing += 8; if (workflowCount) scores.deploymentReadiness += 6; if (basenames.has('.gitignore')) scores.security += 3; if (basenames.has('readme.md')) scores.maintainability += 3;
    Object.keys(scores).forEach((k)=>{ (scores as any)[k]=score((scores as any)[k]); });
    const overall = score(Object.values(scores).reduce((a,b)=>a+b,0)/Object.values(scores).length);
    const severityCounts = { Critical:0, High:0, Medium:0, Low:0, Informational:0 }; findings.forEach(f=>severityCounts[f.severity]++);

    if (verifiedUser) {
      const repoKey = `${parsed.owner}/${parsed.repo}`;
      const revisionKey = String(meta.pushed_at || meta.default_branch || 'latest');
      const hasCritical = severityCounts.Critical > 0;
      const hasHigh = severityCounts.High > 0;
      const notification = hasCritical || hasHigh
        ? { category:'security' as const, priority:(hasCritical?'critical':'high') as 'critical'|'high', title:'Repository security warning', message:`${hasCritical?`${severityCounts.Critical} critical`:`${severityCounts.High} high-priority`} repository finding${(hasCritical?severityCounts.Critical:severityCounts.High)===1?' requires':'s require'} review. Sensitive values are intentionally omitted from this notice.`, actionLabel:'Review Immediately', dedupeKey:`repo-security:${repoKey}:${revisionKey}:${severityCounts.Critical}:${severityCounts.High}` }
        : { category:'repository' as const, priority:'normal' as const, title:'Repository scan completed', message:`${repoKey} finished with repository health ${overall}/100 and ${findings.length} recorded finding${findings.length===1?'':'s'}.`, actionLabel:'View Report', dedupeKey:`repo-scan:${repoKey}:${revisionKey}` };
      await createNotification({ userId:verifiedUser.uid, ...notification, actionScreen:'repository_health', sourceId:repoKey, emailPolicy:'auto' }).catch((error)=>console.warn('[RepositoryAudit] Notification delivery failed without affecting scan:',error));
    }

    res.statusCode=200; res.end(JSON.stringify({ success:true, report:{ scannedAt:new Date().toISOString(), repository:{owner:parsed.owner,name:parsed.repo,url:meta.html_url,description:meta.description,defaultBranch:meta.default_branch,language:meta.language,stars:meta.stargazers_count,lastPush:meta.pushed_at,fileCount:paths.length,truncated:treeTruncated}, scores:{overall,...scores}, severityCounts, findings, signals:{testFiles:testFiles.length,workflowCount,dependencyCount,hasGitignore:basenames.has('.gitignore'),hasReadme:basenames.has('readme.md')}, implementationEvidence, limitations:[`The scanner read ${contents.size} selected source and configuration files. Scores reflect static signals from that sample.`,...(treeTruncated?['The file tree was incomplete, so repository-wide counts and file checks may miss entries.']:[]),'The review examines publicly available repository files.','Dependency vulnerability databases, CodeQL, Dependabot, secret-scanning alerts, pull-request checks, runtime performance, and browser accessibility require separate tooling.'] }}));
  } catch (err:any) {
    if (err instanceof RepositorySourceReadError) {
      res.statusCode = 502;
      res.end(JSON.stringify({ success: false, error: err.message }));
      return;
    }
    console.error('[RepositoryAudit] Error:',err); const status=Number(err?.statusCode)||500; res.statusCode=status; res.end(JSON.stringify({success:false,error:status<500?err.message:'Repository analysis failed.'}));
  }
}
