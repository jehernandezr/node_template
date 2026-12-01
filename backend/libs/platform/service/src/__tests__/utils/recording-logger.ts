import { LoggerPort } from '@platform/observability';

/** A log entry stored by {@link RecordingLogger}. */
export interface RecordedLog {
  readonly message: string;
  readonly fields?: Record<string, unknown>;
}

/** `LoggerPort` that stores informative messages and warnings so the test can check them. */
export class RecordingLogger extends LoggerPort {
  readonly infos: RecordedLog[] = [];
  readonly warnings: RecordedLog[] = [];

  override debug(): void {}

  override info(message: string, fields?: Record<string, unknown>): void {
    this.infos.push({ message, fields });
  }

  override warn(message: string, fields?: Record<string, unknown>): void {
    this.warnings.push({ message, fields });
  }

  override error(): void {}

  override child(): LoggerPort {
    return this;
  }
}
