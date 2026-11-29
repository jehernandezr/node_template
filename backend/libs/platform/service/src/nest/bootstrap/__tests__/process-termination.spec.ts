import { ProcessTermination } from '../process-termination.js';
import { TerminationSignal } from '../termination-signal.enum.js';
import { RecordingTerminationTarget } from './utils/recording-termination-target.js';
import { TerminationChildProcess } from './utils/termination-child-process.js';

describe('ProcessTermination', () => {
  let target: RecordingTerminationTarget;
  let termination: ProcessTermination;

  beforeEach(() => {
    target = new RecordingTerminationTarget();
    termination = new ProcessTermination(target);
  });

  it.each(Object.values(TerminationSignal))(
    'stops the service on %s and then raises the signal again with no listener left',
    async (signal) => {
      let stops = 0;
      termination.watch(() => {
        stops += 1;
        return Promise.resolve();
      });

      target.send(signal);
      await new Promise((resolve) => setImmediate(resolve));

      expect(stops).toBe(1);
      expect(target.kills).toEqual([signal]);
      expect(target.listeners()).toBe(0);
    },
  );

  it('waits for the shutdown before the process ends', async () => {
    let finish: () => void = () => undefined;
    termination.watch(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );

    target.send();
    await new Promise((resolve) => setImmediate(resolve));
    expect(target.kills).toEqual([]);

    finish();
    await new Promise((resolve) => setImmediate(resolve));
    expect(target.kills).toEqual([TerminationSignal.Terminate]);
  });

  it('keeps listening while the shutdown runs, so a repeated signal joins it instead of ending the process', async () => {
    let stops = 0;
    let finish: () => void = () => undefined;
    termination.watch(() => {
      stops += 1;
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    });

    target.send();
    target.send(TerminationSignal.Interrupt);
    await new Promise((resolve) => setImmediate(resolve));
    expect(target.listeners()).toBe(2);

    finish();
    await new Promise((resolve) => setImmediate(resolve));
    expect(stops).toBe(1);
    expect(target.kills).toEqual([TerminationSignal.Terminate]);
  });

  it('prints a failed shutdown and ends the process with code 1', async () => {
    const failure = new Error('shutdown timed out');
    termination.watch(() => Promise.reject(failure));

    target.send();
    await new Promise((resolve) => setImmediate(resolve));

    expect(target.errors.join('')).toContain(failure.message);
    expect(target.exits).toEqual([1]);
    expect(target.kills).toEqual([]);
  });

  it('writes the failed shutdown to stderr before a real process exits with code 1', async () => {
    const end = await new TerminationChildProcess().terminate();

    expect(end.stderr).toContain(TerminationChildProcess.FAILURE);
    expect(end.code).toBe(1);
  }, 30_000);

  it('stops listening once released', () => {
    termination.watch(() => Promise.resolve());

    termination.release();

    expect(target.listeners()).toBe(0);
  });
});
