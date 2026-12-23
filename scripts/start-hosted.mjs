// Starts Plax on a hosting service with nothing to configure: prepares the database, then runs the server.
// Set DATA_DIR to a permanent disk to keep data. Without one, data resets whenever the app restarts.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const server = path.join(import.meta.dirname, '..', 'server');
const env = process.env;

env.DATA_DIR ||= path.join(server, 'data');
mkdirSync(env.DATA_DIR, { recursive: true });
env.DATABASE_URL ||= `file:${path.join(env.DATA_DIR, 'plax.db')}`;
env.DEMO_MODE ||= 'true';
env.TRUST_PROXY ||= '1';

if (!env.JWT_SECRET) {
  // Kept beside the database so a restart does not sign everyone out.
  const file = path.join(env.DATA_DIR, 'jwt-secret');
  if (!existsSync(file)) writeFileSync(file, randomBytes(48).toString('hex'), { mode: 0o600 });
  env.JWT_SECRET = readFileSync(file, 'utf8');
}

function run(...args) {
  const { status } = spawnSync(process.execPath, args, { cwd: server, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}

run('node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate');
if (env.DEMO_MODE === 'true') run('dist/db/seed.js', '--if-empty');

await import('../server/dist/index.js');
