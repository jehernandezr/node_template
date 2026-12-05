import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { CommandRunner } from '../command-runner.mjs';

describe('CommandRunner', () => {
  it('copies the error output of an inherited run to its transcript and keeps its exit code', () => {
    const dir = mkdtempSync(join(tmpdir(), 'command-runner-'));
    const transcript = join(dir, 'transcript.log');

    const result = new CommandRunner().run(
      'bash',
      ['-c', 'echo to-stdout; echo to-stderr >&2; exit 3'],
      { inherit: true, transcript },
    );

    assert.equal(result.status, 3);
    assert.equal(readFileSync(transcript, 'utf8'), 'to-stderr\n');
    rmSync(dir, { recursive: true, force: true });
  });
});
