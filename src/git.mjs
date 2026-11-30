import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
export const MAX_COMMAND_OUTPUT_BYTES = 32 * 1024 * 1024;

export async function command(executable, args, options = {}) {
  const { stdout } = await exec(executable, args, {
    maxBuffer: MAX_COMMAND_OUTPUT_BYTES,
    timeout: 120_000,
    ...options,
  });
  return stdout;
}
