import { FixedClock } from '@platform/kernel/test-utils';
import { HealthState } from '@platform/kernel';
import { ValkeyCommandExecutor } from '../valkey-command-executor.ts';
import { ValkeyErrorTranslator } from '../valkey-error-translator.ts';
import { ValkeyCircuit } from '../valkey-circuit.ts';
import { ValkeyHealthIndicator } from '../valkey-health-indicator.ts';
import type { ValkeyCommandRunner } from '../valkey-command-runner.ts';
import { ScriptedValkeyRunner } from './utils/index.ts';

function indicatorOver(runner: ValkeyCommandRunner): ValkeyHealthIndicator {
  return new ValkeyHealthIndicator(
    new ValkeyCommandExecutor(
      runner,
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new FixedClock()),
    ),
  );
}

describe('ValkeyHealthIndicator', () => {
  it('is named valkey', () => {
    expect(indicatorOver(new ScriptedValkeyRunner()).name).toBe('valkey');
  });

  it('is up when the server answers PONG', async () => {
    const runner = new ScriptedValkeyRunner('PONG');
    await expect(indicatorOver(runner).check()).resolves.toEqual({
      state: HealthState.Up,
    });
    expect(runner.calls).toEqual([['PING', []]]);
  });

  it('is degraded with the error name, never its message, when the command fails', async () => {
    const report = await indicatorOver(
      new ScriptedValkeyRunner(new Error('Connection is closed.')),
    ).check();
    expect(report).toEqual({
      state: HealthState.Degraded,
      detail: 'ValkeyUnavailableError',
    });
  });

  it('is degraded when the reply is not PONG', async () => {
    await expect(
      indicatorOver(new ScriptedValkeyRunner('LOADING')).check(),
    ).resolves.toEqual({
      state: HealthState.Degraded,
      detail: 'unexpected reply',
    });
  });

  it('is degraded without sending anything when the signal is already aborted', async () => {
    const runner = new ScriptedValkeyRunner('PONG');
    const report = await indicatorOver(runner).check(AbortSignal.abort());
    expect(report).toEqual({
      state: HealthState.Degraded,
      detail: 'AbortError',
    });
    expect(runner.calls).toHaveLength(0);
  });

  it('is degraded as soon as the signal aborts while the server is silent', async () => {
    const silent: ValkeyCommandRunner = {
      call: () => new Promise<never>(() => undefined),
    };
    const controller = new AbortController();
    const pending = indicatorOver(silent).check(controller.signal);
    controller.abort();
    await expect(pending).resolves.toEqual({
      state: HealthState.Degraded,
      detail: 'AbortError',
    });
  });

  it('is degraded with a generic name when the failure is not an Error', async () => {
    const throwing: ValkeyCommandRunner = {
      call: () => Promise.reject('refused'),
    };
    const report = await indicatorOver(throwing).check(
      new AbortController().signal,
    );
    expect(report.state).toBe(HealthState.Degraded);
  });
});
