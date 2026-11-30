import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export async function command(executable, args, options = {}) {
  const { stdout } = await exec(executable, args, {
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120_000,
    ...options,
  });
  return stdout;
}
