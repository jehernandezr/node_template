import type { QueryRunner, ReplicationMode } from 'typeorm';
import { InMemoryMetrics } from '@platform/observability/test-utils';
import { PersistenceMetric } from '../persistence-metric.enum.js';
import { ReplicaRunners } from '../replica-runners.js';
import { RecordingLogger } from './utils/recording-logger.js';
import { StubDataSource } from './utils/stub-data-source.js';

/** `DataSource` whose replica connect fails with the given error; it records the mode of each runner. */
class FailingReplicaDataSource extends StubDataSource {
  readonly modes: ReplicationMode[] = [];

  constructor(private readonly failure: Error) {
    super('shard-a');
  }

  override createQueryRunner(mode: ReplicationMode = 'master'): QueryRunner {
    this.modes.push(mode);
    const runner = super.createQueryRunner(mode);
    if (mode === 'slave') {
      Object.defineProperty(runner, 'connect', {
        value: () => Promise.reject(this.failure),
      });
    }
    return runner;
  }
}

describe('ReplicaRunners', () => {
  it('opens a primary runner and counts the fallback when the replica refuses the connection', async () => {
    const metrics = new InMemoryMetrics();
    const dataSource = new FailingReplicaDataSource(
      new Error('connect ECONNREFUSED replica'),
    );

    const runner = await new ReplicaRunners(
      metrics,
      new RecordingLogger(),
    ).open(dataSource, 'shard-a');

    expect(dataSource.modes).toEqual(['slave', 'master']);
    expect(runner).toBe(dataSource.runners[1]);
    expect(metrics.measurements.map(({ name }) => name)).toEqual([
      PersistenceMetric.ReplicaFallbacks,
    ]);
  });

  it('throws the checkout timeout of a saturated replica pool instead of moving its load to the primary', async () => {
    const metrics = new InMemoryMetrics();
    const dataSource = new FailingReplicaDataSource(
      new Error('timeout exceeded when trying to connect'),
    );

    await expect(
      new ReplicaRunners(metrics, new RecordingLogger()).open(
        dataSource,
        'shard-a',
      ),
    ).rejects.toThrow('timeout exceeded when trying to connect');
    expect(dataSource.modes).toEqual(['slave']);
    expect(metrics.measurements).toEqual([]);
  });
});
