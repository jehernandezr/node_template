import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');

/** Machine state that tools leave in the working tree and that is never source. */
const MACHINE_STATE = [/(^|\/)\.terraform\//, /(^|\/)\.terraform\.d\//];

describe('tracked files', () => {
  it('track no terraform plugin cache or checkpoint state', () => {
    const tracked = execFileSync('git', ['ls-files'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
      .split('\n')
      .filter((path) => MACHINE_STATE.some((pattern) => pattern.test(path)));

    assert.deepEqual(tracked, []);
  });
});
