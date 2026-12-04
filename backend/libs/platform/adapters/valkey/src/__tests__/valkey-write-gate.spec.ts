import { SystemClock } from '@platform/kernel';
import { ValkeyCircuit } from '../valkey-circuit.js';
import { ValkeyCommandExecutor } from '../valkey-command-executor.js';
import { ValkeyErrorTranslator } from '../valkey-error-translator.js';
import { ValkeyKeyspace } from '../valkey-keyspace.js';
import { ValkeyWriteGate } from '../valkey-write-gate.js';
import { ReplyErrors, ScriptedValkeyRunner } from './utils/index.js';

const TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
const MOVE = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a02';

function gateOver(runner: ScriptedValkeyRunner): ValkeyWriteGate {
  return new ValkeyWriteGate(
    new ValkeyCommandExecutor(
      runner,
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new SystemClock()),
    ),
    new ValkeyKeyspace('svc'),
  );
}

describe('ValkeyWriteGate', () => {
  it('reads the gate key of the tenant', async () => {
    const runner = new ScriptedValkeyRunner(1);

    await expect(gateOver(runner).isClosed(TENANT)).resolves.toBe(true);
    expect(runner.calls).toEqual([
      ['EXISTS', [`svc:tenant-write-gate:${TENANT}`]],
    ]);
  });

  it('is open when the key does not exist', async () => {
    await expect(
      gateOver(new ScriptedValkeyRunner(0)).isClosed(TENANT),
    ).resolves.toBe(false);
  });

  it('counts as closed when Valkey does not answer', async () => {
    await expect(
      gateOver(
        new ScriptedValkeyRunner(new Error('Connection is closed.')),
      ).isClosed(TENANT),
    ).resolves.toBe(true);
  });

  it('lets a rejected command through as an error', async () => {
    await expect(
      gateOver(
        new ScriptedValkeyRunner(ReplyErrors.of('NOPERM no permissions')),
      ).isClosed(TENANT),
    ).rejects.toThrow('Valkey command EXISTS failed');
  });

  it('closes the gate with the move id only when no move holds it', async () => {
    const runner = new ScriptedValkeyRunner('OK');

    await gateOver(runner).close(TENANT, MOVE);

    expect(runner.calls).toEqual([
      ['SET', [`svc:tenant-write-gate:${TENANT}`, MOVE, 'NX']],
    ]);
  });

  it('opens the gate with a compare-and-delete on the move id', async () => {
    const runner = new ScriptedValkeyRunner(0);

    await gateOver(runner).open(TENANT, MOVE);

    const [command, args] = runner.calls[0] ?? [];
    expect(command).toBe('EVALSHA');
    expect(args?.slice(1)).toEqual([
      1,
      `svc:tenant-write-gate:${TENANT}`,
      MOVE,
    ]);
    expect(runner.calls).toHaveLength(1);
  });
});
