import { execFile } from 'node:child_process';

/**
 * Run a command and parse its stdout as JSON.
 * Resolves with the parsed value even when the command exits non-zero, as long
 * as stdout is valid JSON (some CLIs report errors as JSON with a failing exit
 * code). Rejects with an Error otherwise.
 */
export function execJson(command, args, { timeoutMs = 30_000 } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        const text = String(stdout || '').trim();
        if (text) {
          try {
            resolve(JSON.parse(text));
            return;
          } catch {
            // fall through to the error below
          }
        }
        const reason = error?.code === 'ENOENT'
          ? `${command} not found on PATH`
          : (String(stderr || '').trim().split('\n').pop() || error?.message || 'no JSON output');
        const err = new Error(reason);
        err.code = error?.code;
        reject(err);
      },
    );
  });
}

/** Resolve true if `command` can be found on PATH. */
export function commandExists(command) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  return new Promise((resolve) => {
    execFile(finder, [command], { timeout: 5_000 }, (error) => resolve(!error));
  });
}
