import { FixedClock } from '@platform/kernel/test-utils';
import { ValkeyCircuit } from '../valkey-circuit.ts';
import { ValkeyCommandExecutor } from '../valkey-command-executor.ts';
import { ValkeyErrorTranslator } from '../valkey-error-translator.ts';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyReplayGuard } from '../valkey-replay-guard.ts';
import { ScriptedValkeyRunner } from './utils/index.ts';

const guardOver = (runner: ScriptedValkeyRunner) =>
  new ValkeyReplayGuard(
    new ValkeyCommandExecutor(
      runner,
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new FixedClock()),
    ),
    new ValkeyKeyspace('svc'),
  );

describe('ValkeyReplayGuard', () => {
  it('takes a message key once with SET NX PX', async () => {
    const runner = new ScriptedValkeyRunner('OK');

    await expect(
      guardOver(runner).claim('webhook:gateway:msg-1', 600_000),
    ).resolves.toBe(true);
    expect(runner.calls).toEqual([
      ['SET', ['svc:replay:webhook:gateway:msg-1', '1', 'NX', 'PX', 600_000]],
    ]);
  });

  it('answers false while Valkey still holds the key', async () => {
    await expect(
      guardOver(new ScriptedValkeyRunner(null)).claim('msg-1', 1_000),
    ).resolves.toBe(false);
  });

  it('refuses an empty key and a ttl that is not a positive integer', async () => {
    const guard = guardOver(new ScriptedValkeyRunner('OK'));

    await expect(guard.claim('', 1_000)).rejects.toThrow();
    await expect(guard.claim('msg-1', 0)).rejects.toThrow();
  });
});
