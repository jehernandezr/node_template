import { LoggerPort } from '@platform/observability';

/** A line recorded by {@link RecordingLogger}. */
export interface RecordedLine {
  readonly message: string;
  readonly fields?: Record<string, unknown>;
}

/** Logger that keeps the warnings and errors, to check what a use case reports. */
export class RecordingLogger extends LoggerPort {
  readonly lines: RecordedLine[] = [];

  override debug(): void {}

  override info(): void {}

  override warn(message: string, fields?: Record<string, unknown>): void {
    this.lines.push({ message, fields });
  }

  override error(message: string, fields?: Record<string, unknown>): void {
    this.lines.push({ message, fields });
  }

  override child(): LoggerPort {
    return this;
  }
}
