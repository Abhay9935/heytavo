import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { RunCheck } from '../src/services/workspaceRuns';

const exercise = String.raw`
const fs = require('node:fs');
const cp = require('node:child_process');
const path = require('node:path');
let spec;
try {
  spec = JSON.parse(fs.readFileSync(0, 'utf8'));
  fs.mkdirSync('/work/repo');
  const unpack = cp.spawnSync('tar', ['-xz', '--no-same-owner', '--no-same-permissions', '--strip-components=1', '-C', '/work/repo'], {
    input: Buffer.from(spec.archive, 'base64'), stdio: ['pipe','ignore','ignore'],
  });
  if (unpack.status !== 0) throw Error('snapshot extraction failed');
  for (const edit of spec.edits) {
    const parts = edit.path.split('/');
    let at = '/work/repo';
    for (const part of parts.slice(0, -1)) {
      at = path.join(at, part);
      if (!fs.existsSync(at)) fs.mkdirSync(at);
      if (!fs.lstatSync(at).isDirectory()) throw Error('invalid parent');
    }
    const target = path.join(at, parts.at(-1));
    if (!fs.lstatSync(target, {throwIfNoEntry:false})?.isFile() && fs.lstatSync(target, {throwIfNoEntry:false})) throw Error('invalid destination');
    fs.writeFileSync(target, edit.content);
  }
} catch {
  console.error('Could not prepare the pinned repository or apply proposed files.');
  process.exit(125);
}
const result = cp.spawnSync('/bin/sh', ['-c', spec.command], {
  cwd: '/work/repo', stdio: ['ignore', 'inherit', 'inherit'], env: {
    PATH: process.env.PATH, HOME: '/tmp', CI: 'true', LANG: 'C.UTF-8',
  },
});
if (result.status == null || result.status === 126 || result.status === 127) process.exit(125);
process.exit(result.status === 0 ? 0 : 1);
`;

export function workspaceRunnerConfig() {
  const image = process.env.WORKSPACE_SANDBOX_IMAGE;
  if (!image || !/^[a-zA-Z0-9][\w./:@-]{0,200}$/.test(image))
    return { error: 'The isolated check runner is not configured.' } as const;
  const runtime = process.env.WORKSPACE_SANDBOX_RUNTIME || 'runsc';
  if (runtime !== 'runsc')
    return { error: 'The configured check runtime must be gVisor (runsc).' } as const;
  return { image, runtime };
}

export async function workspaceRunnerBlocker(): Promise<string | undefined> {
  const config = workspaceRunnerConfig();
  if (config.error) return config.error;
  const docker = (args: string[]) => new Promise<string>((resolve, reject) => {
    execFile('docker', args, { timeout: 5000, maxBuffer: 128 * 1024 }, (error, stdout) => {
      if (error) reject(error);
      else resolve(stdout);
    });
  });
  try {
    const [, runtimes] = await Promise.all([
      docker(['image', 'inspect', '--format={{.Id}}', config.image]),
      docker(['info', '--format={{json .Runtimes}}']),
    ]);
    if (Object.hasOwn(JSON.parse(runtimes), config.runtime)) return;
  } catch {
    // The service can report availability without exposing Docker diagnostics.
  }
  return 'The isolated check runner is unavailable. Check that Docker, gVisor, and the configured image are ready.';
}

export async function checkWorkspaceChanges(archive: Buffer, edits: {path: string; content: string}[], command: string, signal?: AbortSignal): Promise<RunCheck> {
  const name = 'Repository check';
  if (signal?.aborted) return { name, status: 'unavailable', output: 'Check cancelled.' };
  const config = workspaceRunnerConfig();
  if (config.error) return { name, status: 'unavailable', output: config.error };
  const { image, runtime } = config;
  const container = 'heytavo-check-' + randomUUID();
  const args = [
    'run', '--rm', '--name', container, '--runtime', runtime, '--pull=never', '--network=none',
    '--cap-drop=ALL', '--security-opt=no-new-privileges', '--read-only', '--user=1000:1000',
    '--pids-limit=128', '--memory=512m', '--cpus=1', '--log-driver=none',
    '--tmpfs=/work:rw,size=256m,uid=1000,gid=1000,mode=0700', '--tmpfs=/tmp:rw,size=64m,mode=1777',
    '-i', '--entrypoint=node', image, '-e', exercise,
  ];
  return new Promise(resolve => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    let timedOut = false;
    const log = (data: Buffer) => { if (output.length < 4000) output += data.toString().slice(0, 4000 - output.length); };
    child.stdout.on('data', log);
    child.stderr.on('data', log);
    child.stdin.on('error', () => {});
    const stop = () => {
      execFile('docker', ['rm', '-f', container], { timeout: 5000 }, () => child.kill('SIGKILL'));
    };
    signal?.addEventListener('abort', stop, { once: true });
    const timer = setTimeout(() => { timedOut = true; stop(); }, 45_000);
    child.on('error', () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      resolve({ name, status: 'unavailable', output: 'The isolated check runner could not start.' });
    });
    child.on('close', code => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      const clean = output.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trim();
      if (signal?.aborted) resolve({ name, status: 'unavailable', output: 'Check cancelled.' });
      else if (timedOut) resolve({ name, status: 'unavailable', output: 'The isolated check exceeded the 45 second limit.' });
      else if (code === 0) resolve({ name, status: 'passed', output: clean || 'The command exited successfully.' });
      else if (code === 1) resolve({ name, status: 'failed', output: clean || 'The check command exited with a failure.' });
      else resolve({ name, status: 'unavailable', output: 'The isolated check could not run. Verify runtime, image, dependencies, and command setup.' });
    });
    child.stdin.end(JSON.stringify({ archive: archive.toString('base64'), edits, command }));
  });
}
