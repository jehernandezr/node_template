import { LogField } from './log-field.enum.ts';
import { LogSink } from './log-sink.ts';
import type { LogRecord } from './log-record.ts';

/**
 * One JSON line per log. It is the destination when telemetry is off
 * (tests, scripts) and the one for Lambda and Fargate, where stdout reaches CloudWatch.
 */
export class StdoutLogSink extends LogSink {
  /**
   * @param stream Where each line goes, ended with a newline: the process stdout by default.
   */
  constructor(
    private readonly stream: Pick<
      NodeJS.WritableStream,
      'write'
    > = process.stdout,
  ) {
    super();
  }

  override write(record: LogRecord): void {
    this.stream.write(
      `${JSON.stringify({
        ...record.fields,
        [LogField.Timestamp]: record.timestamp.toISOString(),
        [LogField.Level]: record.level,
        [LogField.Service]: record.service,
        [LogField.Context]: record.context,
        [LogField.Message]: record.message,
      })}\n`,
    );
  }
}
