import { FixedClock } from '@platform/kernel/test-utils';
import { MemoryLogSink } from './utils/memory-log-sink.ts';
import { LogLevel } from '../logging/log-level.enum.ts';

describe('MemoryLogSink', () => {
  it('keeps every written record in order', () => {
    const sink = new MemoryLogSink();
    const timestamp = new FixedClock().now();

    sink.write({
      level: LogLevel.Info,
      message: 'first',
      timestamp,
      service: 'svc',
      fields: {},
    });
    sink.write({
      level: LogLevel.Error,
      message: 'second',
      timestamp,
      service: 'svc',
      fields: {},
    });

    expect(sink.records.map((record) => record.message)).toEqual([
      'first',
      'second',
    ]);
  });
});
