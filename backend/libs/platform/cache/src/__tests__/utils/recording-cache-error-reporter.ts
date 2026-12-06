import { CacheErrorReporter } from '../../cache-error-reporter.ts';

/** Test reporter that stores each reported failure. */
export class RecordingCacheErrorReporter extends CacheErrorReporter {
  readonly errors: unknown[] = [];

  override report(error: unknown): void {
    this.errors.push(error);
  }
}
