import { CursorCodec, IdCursor } from '@platform/criteria';
import type { UserRef } from '@contracts/platform';
import type { ListTaskChangesInput, ListTasksRequest } from '@contracts/tasks';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  InMemoryTransactionManager,
  RecordingMessageBus,
} from '@platform/messaging/test-utils';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { CreateTaskUseCase } from '../../application/use-cases/create-task.use-case.js';
import { DeleteTaskUseCase } from '../../application/use-cases/delete-task.use-case.js';
import { GetTaskQuery } from '../../application/queries/get-task.query.js';
import { ListTaskChangesQuery } from '../../application/queries/list-task-changes.query.js';
import { ListTasksQuery } from '../../application/queries/list-tasks.query.js';
import { UpdateTaskUseCase } from '../../application/use-cases/update-task.use-case.js';
import { TaskCursors } from '../../application/task-cursors.js';
import type { CreateTaskCommand } from '../../application/use-cases/create-task.command.js';
import type { DeleteTaskCommand } from '../../application/use-cases/delete-task.command.js';
import type { UpdateTaskCommand } from '../../application/use-cases/update-task.command.js';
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
  private readonly context = new RequestContextStore(
    new Tracing(new Redactor()),
  );
  private readonly tenants = new TenantContext(this.context);
  readonly tasks = new InMemoryTaskRepository(this.context);
  readonly search = new InMemoryTaskSearch(this.tasks);
  private readonly ids = new SequentialIdGenerator();

  private readonly codec = new CursorCodec();
  private readonly cursors = new TaskCursors(
    new IdCursor(this.codec),
    this.codec,
  );
  private readonly createTask = new CreateTaskUseCase(
    this.tasks,
    this.search,
    this.bus,
    this.transactions,
    this.ids,
    this.clock,
  );
  private readonly updateTask = new UpdateTaskUseCase(
    this.tasks,
    this.search,
    this.bus,
    this.transactions,
    this.clock,
  );
  private readonly deleteTask = new DeleteTaskUseCase(
    this.tasks,
    this.search,
    this.bus,
    this.transactions,
    this.clock,
  );
  private readonly getTask = new GetTaskQuery(this.tasks);
  private readonly listTasks = new ListTasksQuery(
    this.tasks,
    this.search,
    this.cursors,
  );
  private readonly listChanges = new ListTaskChangesQuery(
    this.tasks,
    this.cursors,
  );

  /** Creates a task, in the command's tenant as the HTTP entry opens it. */
  readonly create = {
    execute: (command: CreateTaskCommand) =>
      this.inTenant(command.tenantId, () => this.createTask.execute(command)),
  };

  /** Updates a task, in the command's tenant as the HTTP entry opens it. */
  readonly update = {
    execute: (command: UpdateTaskCommand) =>
      this.inTenant(command.tenantId, () => this.updateTask.execute(command)),
  };

  /** Deletes a task, in the command's tenant as the HTTP entry opens it. */
  readonly remove = {
    execute: (command: DeleteTaskCommand) =>
      this.inTenant(command.tenantId, () => this.deleteTask.execute(command)),
  };

  /** Reads a task, in the given tenant as the HTTP entry opens it. */
  readonly get = {
    execute: (tenantId: string, taskId: string) =>
      this.inTenant(tenantId, () => this.getTask.execute(taskId)),
  };

  /** Lists tasks, in the given tenant as the HTTP entry opens it. */
  readonly list = {
    execute: (tenantId: string, request: ListTasksRequest) =>
      this.inTenant(tenantId, () => this.listTasks.execute(request)),
  };

  /** Lists task changes, in the input's tenant as the internal API entry opens it. */
  readonly changes = {
    execute: (input: ListTaskChangesInput) =>
      this.inTenant(input.tenantId, () => this.listChanges.execute(input)),
  };

  /** Creates a task by Ana in the main tenant. */
  aTask(title = 'Prepare the meeting', description = 'With the client') {
    return this.create.execute({
      tenantId: TasksHarness.TENANT,
      actor: TasksHarness.ANA,
      title,
      description,
    });
  }

  /**
   * Runs work with a tenant in the request context, as the entries do.
   * @param tenantId Tenant of the work.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  inTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    return this.tenants.run({ tenantId }, fn);
  }
}
