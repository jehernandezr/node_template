import { DurationMs } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { EventBatchWriter } from '../event-batch-writer.ts';
import { EventBatches } from '../event-batches.ts';
import { EventRecorder } from '../event-recorder.ts';
import { AnalyticsErrorCode } from '../errors/analytics-error-code.enum.ts';
import { AnalyticsError } from '../errors/analytics-error.ts';
import { InMemoryEventLake } from '../in-memory-event-lake.ts';
import { AnalyticsEventSamples } from './utils/index.ts';

class RefusingWriter extends EventBatchWriter {
  refusals = 1;
  readonly keys: string[] = [];

  override async write(key: string): Promise<void> {
    if (this.refusals > 0) {
      this.refusals -= 1;
      throw AnalyticsError.storeUnavailable('lake down');
    }
    this.keys.push(key);
  }
}

describe('EventRecorder', () => {
  it('writes one batch per name and day once the buffer is full', async () => {
    const lake = new InMemoryEventLake();
    const recorder = new EventRecorder(lake, new SequentialIdGenerator(), 3);

    await recorder.record(AnalyticsEventSamples.heartbeat('a'));
    await recorder.record(AnalyticsEventSamples.heartbeat('b', DurationMs.Day));
    expect(lake.contents().size).toBe(0);
    await recorder.record(
      AnalyticsEventSamples.heartbeat('c', DurationMs.Hour),
    );

    const keys = [...lake.contents().keys()];
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(
      /^events\/name=player\.heartbeat\/dt=2025-01-01\/.+\.ndjson$/,
    );
    expect(keys[1]).toContain('dt=2025-01-02');
    expect(recorder.pending()).toBe(0);
    const firstDay = lake.contents().get(keys[0] ?? '') ?? '';
    expect(
      EventBatches.decode('player.heartbeat', firstDay).map(
        (event) => event.id,
      ),
    ).toEqual(['a', 'c']);
  });

  it('keeps a batch the lake refused and writes it on the next flush', async () => {
    const writer = new RefusingWriter();
    const recorder = new EventRecorder(writer, new SequentialIdGenerator());
    await recorder.record(AnalyticsEventSamples.heartbeat('a'));

    await expect(recorder.flush()).rejects.toMatchObject({
      code: AnalyticsErrorCode.StoreUnavailable,
    });
    expect(recorder.pending()).toBe(1);
    expect(await recorder.flush()).toBe(1);
    expect(writer.keys).toHaveLength(1);
  });

  it('refuses an event the table cannot keep', async () => {
    const recorder = new EventRecorder(
      new InMemoryEventLake(),
      new SequentialIdGenerator(),
    );

    await expect(
      recorder.record({
        ...AnalyticsEventSamples.heartbeat('a'),
        name: 'Player Heartbeat',
      }),
    ).rejects.toMatchObject({ code: AnalyticsErrorCode.InvalidEvent });
    await expect(
      recorder.record(
        AnalyticsEventSamples.heartbeat('b', 0, { 'Bad-Key': 1 }),
      ),
    ).rejects.toMatchObject({ code: AnalyticsErrorCode.InvalidEvent });
  });
});
