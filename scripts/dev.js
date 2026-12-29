import { spawn } from 'node:child_process';

const processes = [];

function run(label, args) {
  const isWin = process.platform === 'win32';
  const child = spawn(isWin ? 'npm.cmd' : 'npm', args, {
    stdio: 'pipe',
    env: process.env,
    shell: isWin,
  });

  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      console.log(`[${label}] ${line}`);
    }
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      console.error(`[${label}] ${line}`);
    }
  });

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });

  processes.push(child);
}

run('server', ['--prefix', 'server', 'run', 'dev']);
run('client', ['--prefix', 'client', 'run', 'dev']);

function shutdown() {
  for (const proc of processes) {
    if (!proc.killed) {
      proc.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
