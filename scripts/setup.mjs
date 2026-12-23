// One-time setup: installs the API, creates server/.env, builds the database, adds demo data.
// Safe to run again: it keeps an existing .env and never touches existing data.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const server = path.join(import.meta.dirname, '..', 'server');
const envFile = path.join(server, '.env');

function run(label, command) {
  console.log(`\n> ${label}`);
  const { status } = spawnSync(command, { cwd: server, stdio: 'inherit', shell: true });
  if (status !== 0) {
    console.error(`\nSetup stopped at: ${label}. Fix the error above, then run "npm run setup" again.`);
    process.exit(status ?? 1);
  }
}

if (existsSync(envFile)) {
  console.log('Keeping your existing server/.env');
} else {
  const secret = randomBytes(48).toString('hex');
  const template = readFileSync(path.join(server, '.env.example'), 'utf8');
  writeFileSync(envFile, template.replace('JWT_SECRET=""', `JWT_SECRET="${secret}"`));
  console.log('Created server/.env with a fresh secret');
}

run('Installing the API', 'npm install');
run('Creating the database', 'npm run db:push');
run('Adding demo data', 'npm run db:seed -- --if-empty');

console.log('\nReady. Start Plax with: npm run dev');
