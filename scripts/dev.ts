import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isPortFree, type LocalPostgres, startPostgres } from './postgres.ts';

const defaultPort = 3001;
const readyTimeoutMs = 60_000;

const shellPort = process.env.PORT;
if (existsSync('.env')) process.loadEnvFile('.env');

let postgres: LocalPostgres | undefined;
let claimedPort: number | undefined;
let stopping = false;
const children = new Set<ReturnType<typeof spawn>>();

function start(args: string[], env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, args, { stdio: 'inherit', env });
  children.add(child);
  const exited = new Promise<number>((done) => {
    child.once('exit', (code) => {
      children.delete(child);
      done(code ?? 1);
    });
  });
  return exited;
}

async function runOnce(script: string, env: NodeJS.ProcessEnv) {
  const code = await start([script], env);
  if (code !== 0 && !stopping) throw new Error(`${script} failed`);
}

async function announce(port: number, docs: boolean) {
  const url = `http://localhost:${port}`;
  const deadline = Date.now() + readyTimeoutMs;
  while (!stopping && Date.now() < deadline) {
    const response = await fetch(`${url}/healthz`).catch(() => undefined);
    if (response?.ok) {
      console.log(`\nAPI ready on ${url}${docs ? `\nDocs on ${url}/docs` : ''}\n`);
      return;
    }
    await new Promise((done) => setTimeout(done, 200));
  }
}

const claimFile = (port: number) => join(tmpdir(), `dev-port-${port}`);

// Two copies that start together both see a free port before either one listens on it. The first to
// create this file gets the port. A file left by a run that was killed names a process that's gone.
async function claim(port: number): Promise<boolean> {
  const file = claimFile(port);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await writeFile(file, String(process.pid), { flag: 'wx' });
      claimedPort = port;
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const owner = Number(await readFile(file, 'utf8').catch(() => ''));
      if (!owner || isRunning(owner)) return false;
      await rm(file, { force: true });
    }
  }
  return false;
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

// A port set in the shell is a request, so a taken one is an error. Otherwise try the next one.
async function choosePort(): Promise<number> {
  let port = Number(shellPort || process.env.PORT || defaultPort);
  while (!((await isPortFree(port)) && (await claim(port)))) {
    if (shellPort) throw new Error(`Port ${port} is taken. Set PORT to a free one.`);
    port += 1;
  }
  return port;
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    stopping = true;
    for (const child of children) child.kill('SIGTERM');
  });
}

async function main(): Promise<number> {
  const env: NodeJS.ProcessEnv = {
    DOCS_ENABLED: 'true',
    SHUTDOWN_DRAIN_SECONDS: '0',
    ...process.env,
  };
  if (!env.DATABASE_URL) {
    console.log('Starting local Postgres in .data/postgres');
    postgres = await startPostgres('.data/postgres');
    env.DATABASE_URL = postgres.appUrl;
    env.MIGRATION_DATABASE_URL = postgres.ownerUrl;
    if (!stopping) await runOnce('src/db/migrate.ts', env);
    if (!stopping) await runOnce('src/db/seed.ts', env);
  }
  if (stopping) return 0;

  const port = await choosePort();
  env.PORT = String(port);
  void announce(port, env.DOCS_ENABLED === 'true');
  const code = await start(['--watch', 'src/index.ts'], env);
  return stopping ? 0 : code;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  if (error instanceof Error && error.cause) console.error(error.cause);
  process.exitCode = 1;
} finally {
  stopping = true;
  if (claimedPort) await rm(claimFile(claimedPort), { force: true });
  await postgres?.stop();
}
