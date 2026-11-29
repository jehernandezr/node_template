import { ProcessTermination } from '../../process-termination.js';

/**
 * Child process of the termination test: its shutdown always fails with the message of its first argument, and it
 * says `ready` on stdout once it listens for the signals.
 */
class FailingShutdownProcess {
  private static readonly LIFETIME_MS = 60_000;

  constructor(private readonly failure: string) {}

  /** Watches the signals of this process and stays alive until one of them ends it. */
  run(): void {
    new ProcessTermination(process).watch(() =>
      Promise.reject(new Error(this.failure)),
    );
    setTimeout(() => undefined, FailingShutdownProcess.LIFETIME_MS);
    process.stdout.write('ready\n');
  }
}

new FailingShutdownProcess(process.argv[2] ?? '').run();
