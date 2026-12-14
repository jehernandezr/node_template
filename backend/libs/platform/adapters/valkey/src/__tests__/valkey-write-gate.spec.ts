import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ValkeyCircuit } from '../valkey-circuit.ts';
import { ValkeyCommandExecutor } from '../valkey-command-executor.ts';
import { ValkeyErrorTranslator } from '../valkey-error-translator.ts';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyWriteGate } from '../valkey-write-gate.ts';
import { ReplyErrors, ScriptedValkeyRunner } from './utils/index.ts';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();
const MOVE = ids.next().toString();
const OTHER_MOVE = ids.next().toString();

function gateOver(runner: ScriptedValkeyRunner): ValkeyWriteGate {
  return new ValkeyWriteGate(
    new ValkeyCommandExecutor(
      runner,
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new FixedClock()),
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

  it('closes the gate with a script that keeps the move already holding it', async () => {
    const runner = new ScriptedValkeyRunner(MOVE);

    await expect(gateOver(runner).close(TENANT, MOVE)).resolves.toBe(true);

    const [command, args] = runner.calls[0] ?? [];
    expect(command).toBe('EVALSHA');
    expect(args?.slice(1)).toEqual([
      1,
      `svc:tenant-write-gate:${TENANT}`,
      MOVE,
      '1',
    ]);
    expect(runner.calls).toHaveLength(1);
  });

  it('tells the caller that another move holds the gate', async () => {
    const runner = new ScriptedValkeyRunner(OTHER_MOVE);

    await expect(gateOver(runner).close(TENANT, MOVE)).resolves.toBe(false);
  });

  it('opens the gate with a compare-and-delete on the move id or the unowned value', async () => {
    const runner = new ScriptedValkeyRunner(0);

    await gateOver(runner).open(TENANT, MOVE);

    const [command, args] = runner.calls[0] ?? [];
    expect(command).toBe('EVALSHA');
    expect(args?.slice(1)).toEqual([
      1,
      `svc:tenant-write-gate:${TENANT}`,
      MOVE,
      '1',
    ]);
    expect(runner.calls).toHaveLength(1);
  });
});
