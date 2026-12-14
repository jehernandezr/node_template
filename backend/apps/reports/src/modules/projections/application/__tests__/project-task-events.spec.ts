import { DurationMs } from '@platform/kernel';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { TaskField, TaskStatus } from '@contracts/tasks';
import { TenantTestContext } from '@platform/persistence/test-utils';
import { InMemoryTaskProjection } from '../../__tests__/utils/index.ts';
import { ProjectTaskEventsUseCase } from '../project-task-events.use-case.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const CREATED_AT = new FixedClock().now();
const at = (hours: number): Date =>
  new Date(CREATED_AT.getTime() + hours * DurationMs.Hour);
const dayOf = (instant: Date): string => instant.toISOString().slice(0, 10);
const DONE_AT = at(49);
const MONTH = { from: dayOf(CREATED_AT), to: dayOf(at(29 * 24)) };

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();
const OTHER = ids.next().toString();
const TASK = ids.next().toString();
const ACTOR = {
  userId: ids.next().toString(),
  homeTenantId: TENANT,
};

class TaskEventsHarness {
  private readonly tenant = new TenantTestContext(new RecordingLogger());
  readonly projection = new InMemoryTaskProjection(this.tenant);
  readonly events = this.tenant.delivered(
    new ProjectTaskEventsUseCase(
      this.projection,
      new InMemoryTransactionManager(),
    ),
  );

  created(version = 1, tenantId = TENANT): Promise<void> {
    return this.events.created({
      tenantId,
      taskId: TASK,
      status: TaskStatus.Open,
      version,
      createdBy: ACTOR,
      createdAt: CREATED_AT.toISOString(),
    });
  }

  moved(
    from: TaskStatus,
    to: TaskStatus,
    version: number,
    at: string,
  ): Promise<void> {
    return this.events.updated({
      tenantId: TENANT,
      taskId: TASK,
      changedFields: [TaskField.Status],
      statusBefore: from,
      statusAfter: to,
      version,
      actor: ACTOR,
      createdBy: ACTOR,
      updatedAt: at,
    });
  }

  task() {
    return this.projection.tasksOf(TENANT)[0];
  }

  countsOfTheMonth() {
    return this.tenant.run(TENANT, () => this.projection.statusCounts(MONTH));
  }
}

describe('ProjectTaskEventsUseCase', () => {
  it('projects a created task with its status and creation date', async () => {
    const harness = new TaskEventsHarness();

    await harness.created();

    expect(harness.task()).toMatchObject({
      status: TaskStatus.Open,
      version: 1,
      createdAt: CREATED_AT,
    });
    await expect(
      harness.events.created({
        tenantId: OTHER,
        taskId: TASK,
        status: TaskStatus.Open,
        version: 1,
        createdBy: ACTOR,
        createdAt: CREATED_AT.toISOString(),
      }),
    ).resolves.toBeUndefined();
    expect(harness.projection.tasksOf(OTHER)).toHaveLength(1);
    expect(harness.projection.tasksOf(TENANT)).toHaveLength(1);
  });

  it('dates the completion when the task moves into done, and not again when it changes while done', async () => {
    const harness = new TaskEventsHarness();
    await harness.created();

    await harness.moved(
      TaskStatus.Open,
      TaskStatus.Done,
      2,
      DONE_AT.toISOString(),
    );
    await harness.moved(
      TaskStatus.Done,
      TaskStatus.Done,
      3,
      at(145).toISOString(),
    );

    expect(harness.task()).toMatchObject({
      status: TaskStatus.Done,
      doneAt: DONE_AT,
    });
  });

  it('clears the completion of a task that is reopened', async () => {
    const harness = new TaskEventsHarness();
    await harness.created();
    await harness.moved(
      TaskStatus.Open,
      TaskStatus.Done,
      2,
      DONE_AT.toISOString(),
    );

    await harness.moved(
      TaskStatus.Done,
      TaskStatus.InProgress,
      3,
      at(73).toISOString(),
    );

    expect(harness.task()).toMatchObject({ status: TaskStatus.InProgress });
    expect(harness.task()?.doneAt).toBeUndefined();
  });

  it('keeps the newest version when events arrive out of order', async () => {
    const harness = new TaskEventsHarness();
    await harness.moved(
      TaskStatus.Open,
      TaskStatus.Done,
      2,
      DONE_AT.toISOString(),
    );

    await harness.created(1);

    expect(harness.task()).toMatchObject({
      status: TaskStatus.Done,
      version: 2,
      createdAt: CREATED_AT,
    });
  });

  it('counts the live tasks of the period by status', async () => {
    const harness = new TaskEventsHarness();

    await harness.created();

    await expect(harness.countsOfTheMonth()).resolves.toEqual([
      { status: TaskStatus.Open, count: 1 },
    ]);
  });

  it('leaves a deleted task out of the counts of its period', async () => {
    const harness = new TaskEventsHarness();
    await harness.created();

    await harness.events.deleted({
      tenantId: TENANT,
      taskId: TASK,
      status: TaskStatus.Open,
      version: 2,
      actor: ACTOR,
      deletedAt: at(25).toISOString(),
    });

    await expect(harness.countsOfTheMonth()).resolves.toEqual([]);
  });
});
