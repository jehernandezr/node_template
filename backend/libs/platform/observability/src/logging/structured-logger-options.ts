import type { Clock } from '@platform/kernel';
import type { RequestContextStore } from '../context/request-context-store.ts';
import type { Redactor } from '../redaction/redactor.ts';
import type { Tracing } from '../tracing/tracing.ts';
import type { LogLevel } from './log-level.enum.ts';
import type { LogLevelOverride } from './log-level-override.ts';
import type { LogSink } from './log-sink.ts';

export interface StructuredLoggerOptions {
  readonly service: string;
  readonly level: LogLevel;
  /** Modules (`context` values) that emit debug regardless of the level. */
  readonly debugContexts: readonly string[];
  readonly sink: LogSink;
  readonly redactor: Redactor;
  readonly contextStore: RequestContextStore;
  /** Source of the active span ids when there is no open context. */
  readonly tracing: Tracing;
  readonly clock: Clock;
  /** Levels set while the process runs, over `level`. */
  readonly override?: LogLevelOverride;
  /** Value of the `context` field of this logger. */
  readonly context?: string;
}
