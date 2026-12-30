// Cross-platform launcher for the local PocketBase binary.
// Uses pocketbase.exe on Windows and ./pocketbase on Linux/macOS.
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const dir = dirname(fileURLToPath(import.meta.url));
// PocketBase reads --encryptionEnv straight from process.env, so load local
// .env files before spawning (same precedence as apps/api).
dotenv.config({ path: resolve(dir, '.env') });
dotenv.config({ path: resolve(dir, '../../.env') });
const binary = process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase';
const exe = join(dir, binary);

const child = spawn(exe, process.argv.slice(2), {
  cwd: dir,
  stdio: 'inherit',
  env: process.env,
});

child.on('error', (err) => {
  console.error(`Unable to start ${binary}: ${err.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});
