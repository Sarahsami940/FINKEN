// Builds a release for a server: the web app (account mode, API at /api) and
// the API, packed with the files `npm ci` needs, into release/finken-<commit>.tar.gz.
// Build here, not on the server: building needs more memory than a small server has spare.
// Steps on the server: docs/DEPLOY-LIGHTSAIL.md.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const run = (command, env = {}) => execSync(command, { stdio: 'inherit', env: { ...process.env, ...env } });

const commit = execSync('git rev-parse --short HEAD').toString().trim();
const changed = execSync('git status --porcelain --untracked-files=no').toString().trim();
if (changed) console.warn('Note: there are uncommitted changes; they are included in this release.');

run('npm run build -w @finken/web', { VITE_API_URL: '/api' });
run('npm run build -w @finken/api');

const files = [
  'package.json',
  'package-lock.json',
  'packages/domain/package.json',
  'apps/api/package.json',
  'apps/web/package.json',
  'tests/e2e/package.json',
  'tests/browser/package.json',
  'apps/api/dist',
  'apps/api/migrations',
  'apps/web/dist',
];
for (const f of files) if (!existsSync(f)) throw new Error(`Missing ${f}`);

mkdirSync('release', { recursive: true });
const out = `release/finken-${commit}.tar.gz`;
run(`tar -czf ${out} ${files.join(' ')}`);
console.log(`\nRelease ready: ${out}`);
