import { CursorCodec, IdCursor } from '@platform/criteria';
import type { UserRef } from '@contracts/platform';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  InMemoryTransactionManager,
  RecordingMessageBus,
} from '@platform/messaging/test-utils';
import { UnroutedShardScopes } from '@platform/persistence/test-utils';
import { CreateTaskUseCase } from '../../application/use-cases/create-task.use-case.js';
import { DeleteTaskUseCase } from '../../application/use-cases/delete-task.use-case.js';
import { GetTaskQuery } from '../../application/queries/get-task.query.js';
import { ListTaskChangesQuery } from '../../application/queries/list-task-changes.query.js';
import { ListTasksQuery } from '../../application/queries/list-tasks.query.js';
import { UpdateTaskUseCase } from '../../application/use-cases/update-task.use-case.js';
import { TaskCursors } from '../../application/task-cursors.js';
import { InMemoryTaskRepository } from './in-memory-task.repository.js';
import { InMemoryTaskSearch } from './in-memory-task-search.js';

/** The task use cases built over in-memory fakes, with a deterministic clock and ids. */
export class TasksHarness {
  static readonly TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
  static readonly OTHER_TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a02';
  static readonly ANA: UserRef = {
    userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
    homeTenantId: TasksHarness.TENANT,
  };
  static readonly BEA: UserRef = {
    userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b02',
    homeTenantId: TasksHarness.TENANT,
  };

  readonly clock = new FixedClock(new Date('2026-11-20T10:00:00.000Z'));
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  private readonly scopes = new UnroutedShardScopes();
  private readonly scope = this.scopes.scope;
  private readonly shard = this.scopes.scopes;
  readonly tasks = new InMemoryTaskRepository(this.scope);
  readonly search = new InMemoryTaskSearch(this.tasks);
  private readonly ids = new SequentialIdGenerator();

  readonly create = new CreateTaskUseCase(
    this.tasks,
    this.search,
    this.bus,
    this.shard,
    this.transactions,
    this.ids,
    this.clock,
  );
  readonly update = new UpdateTaskUseCase(
    this.tasks,
    this.search,
    this.bus,
    this.shard,
    this.transactions,
    this.clock,
  );
  readonly remove = new DeleteTaskUseCase(
    this.tasks,
    this.search,
    this.bus,
    this.shard,
    this.transactions,
    this.clock,
  );
  readonly get = new GetTaskQuery(this.tasks, this.shard);
  private readonly codec = new CursorCodec();
  private readonly cursors = new TaskCursors(
    new IdCursor(this.codec),
    this.codec,
  );
  readonly list = new ListTasksQuery(
    this.tasks,
    this.search,
    this.shard,
    this.cursors,
  );
  readonly changes = new ListTaskChangesQuery(
    this.tasks,
    this.shard,
    this.cursors,
  );

  /** Creates a task by Ana in the main tenant. */
  aTask(title = 'Prepare the meeting', description = 'With the client') {
    return this.create.execute({
      tenantId: TasksHarness.TENANT,
      actor: TasksHarness.ANA,
      title,
      description,
    });
  }
}
