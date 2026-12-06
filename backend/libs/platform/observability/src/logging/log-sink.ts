import type { LogRecord } from './log-record.ts';

/** Destination of the logs. There is only one so each line is not paid for or stored twice. */
export abstract class LogSink {
  /**
   * Writes a structured log record.
   * @param record Log record.
   */
  abstract write(record: LogRecord): void;
}
