import { LoggerPort, LogLevel } from '../../index.ts';

/** One record a `RecordingLogger` received. */
export interface RecordedLog {
  readonly level: LogLevel;
  readonly message: string;
  readonly fields?: Record<string, unknown>;
}

/** Logger that keeps every record in memory for tests; its children write to the same records. */
export class RecordingLogger extends LoggerPort {
  readonly entries: RecordedLog[] = [];

  override debug(message: string, fields?: Record<string, unknown>): void {
    this.record(LogLevel.Debug, message, fields);
  }

  override info(message: string, fields?: Record<string, unknown>): void {
    this.record(LogLevel.Info, message, fields);
  }

  override warn(message: string, fields?: Record<string, unknown>): void {
    this.record(LogLevel.Warn, message, fields);
  }

  override error(message: string, fields?: Record<string, unknown>): void {
    this.record(LogLevel.Error, message, fields);
  }

  override child(): LoggerPort {
    return this;
  }

  /**
   * The records of one level, in the order they arrived.
   * @param level Level to keep.
   * @returns The records.
   */
  at(level: LogLevel): RecordedLog[] {
    return this.entries.filter((entry) => entry.level === level);
  }

  /** The info records. */
  get infos(): RecordedLog[] {
    return this.at(LogLevel.Info);
  }

  /** The warnings. */
  get warnings(): RecordedLog[] {
    return this.at(LogLevel.Warn);
  }

  /** The errors. */
  get errors(): RecordedLog[] {
    return this.at(LogLevel.Error);
  }

  private record(
    level: LogLevel,
    message: string,
    fields: Record<string, unknown> | undefined,
  ): void {
    this.entries.push(
      fields === undefined ? { level, message } : { level, message, fields },
    );
  }
}
