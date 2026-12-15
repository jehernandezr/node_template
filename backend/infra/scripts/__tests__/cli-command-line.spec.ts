import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { describe, it } from 'node:test';
import { CliCommandLine, CliExit } from '../cli-command-line.ts';

class CapturedStream extends Writable {
  text = '';

  override _write(
    chunk: Buffer,
    _encoding: BufferEncoding,
    done: (error?: Error | null) => void,
  ): void {
    this.text += chunk.toString();
    done();
  }
}

const commandLine = new CliCommandLine('Usage: tool <a> <b>', { pair: 2 });

describe('CliCommandLine', () => {
  it('runs a known command with its arguments and returns its exit code', () => {
    const err = new CapturedStream();
    let received: unknown[] = [];

    const exit = commandLine.run(['pair', 'x', 'y'], err, (command, args) => {
      received = [command, args];
      return CliExit.Success;
    });

    assert.equal(exit, CliExit.Success);
    assert.deepEqual(received, ['pair', ['x', 'y']]);
    assert.equal(err.text, '');
  });

  for (const argv of [[], ['other', 'x', 'y'], ['pair', 'x'], ['toString']]) {
    it(`prints the usage for ${JSON.stringify(argv)} without running anything`, () => {
      const err = new CapturedStream();

      const exit = commandLine.run(argv, err, () => {
        throw new Error('ran');
      });

      assert.equal(exit, CliExit.Usage);
      assert.equal(err.text, 'Usage: tool <a> <b>\n');
    });
  }

  it('prints the message of a thrown error and fails', () => {
    const err = new CapturedStream();

    const exit = commandLine.run(['pair', 'x', 'y'], err, () => {
      throw new Error('the manifest has no service tasks');
    });

    assert.equal(exit, CliExit.Failed);
    assert.equal(err.text, 'the manifest has no service tasks\n');
  });
});
