import {
  AiToolLoop,
  InMemoryAiUsage,
  type AiUserBudget,
  type LlmProvider,
} from '@platform/ai';
import { CursorCodec, IdCursor } from '@platform/criteria';
import type { UserRef } from '@contracts/platform';
import type {
  AskAssistantRequest,
  ListTaskChangesInput,
  ListTasksRequest,
} from '@contracts/tasks';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { AskAssistantUseCase } from '../../application/ask-assistant.use-case.ts';
import { CreateTaskUseCase } from '../../application/create-task.use-case.ts';
import { DeleteTaskUseCase } from '../../application/delete-task.use-case.ts';
import { GetTaskUseCase } from '../../application/get-task.use-case.ts';
import { ListTaskChangesUseCase } from '../../application/list-task-changes.use-case.ts';
import { ListTasksUseCase } from '../../application/list-tasks.use-case.ts';
import { UpdateTaskUseCase } from '../../application/update-task.use-case.ts';
import { TaskCursors } from '../../application/task-cursors.ts';
import type { CreateTaskInput } from '../../application/create-task.use-case.ts';
import type { DeleteTaskInput } from '../../application/delete-task.use-case.ts';
import type { UpdateTaskInput } from '../../application/update-task.use-case.ts';
import { InMemoryTaskRepository } from './in-memory-task.repository.ts';
import { InMemoryTaskSearch } from './in-memory-task-search.ts';

/** The task use cases built over in-memory fakes, with a deterministic clock and ids. */
export class TasksHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = TasksHarness.ids.next().toString();
  static readonly OTHER_TENANT = TasksHarness.ids.next().toString();
  static readonly ANA: UserRef = {
    userId: TasksHarness.ids.next().toString(),
    homeTenantId: TasksHarness.TENANT,
  };
  static readonly BEA: UserRef = {
    userId: TasksHarness.ids.next().toString(),
    homeTenantId: TasksHarness.TENANT,
  };

  readonly clock = new FixedClock();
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
  private readonly getTask = new GetTaskUseCase(this.tasks);
  private readonly listTasks = new ListTasksUseCase(
    this.tasks,
    this.search,
    this.cursors,
  );
  private readonly listChanges = new ListTaskChangesUseCase(
    this.tasks,
    this.cursors,
  );

  /** Creates a task, in the command's tenant as the HTTP entry opens it. */
  readonly create = {
    execute: (command: CreateTaskInput) =>
      this.inTenant(command.tenantId, () => this.createTask.execute(command)),
  };

  /** Updates a task, in the command's tenant as the HTTP entry opens it. */
  readonly update = {
    execute: (command: UpdateTaskInput) =>
      this.inTenant(command.tenantId, () => this.updateTask.execute(command)),
  };

  /** Deletes a task, in the command's tenant as the HTTP entry opens it. */
  readonly remove = {
    execute: (command: DeleteTaskInput) =>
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

  /**
   * The assistant over a model, asking as Ana in the given tenant as the HTTP entry opens it.
   * @param provider The model.
   * @param budget Daily token allowance of each user; `null` limits nobody.
   * @returns The use case, bound to the tenant at each call.
   */
  assistant(provider: LlmProvider, budget: AiUserBudget | null = null) {
    const useCase = new AskAssistantUseCase(
      new AiToolLoop(provider, new InMemoryAiUsage(), null, budget),
      this.listTasks,
    );
    return {
      execute: (
        tenantId: string,
        request: AskAssistantRequest,
        onText: ((text: string) => void) | null = null,
      ) =>
        this.inTenant(tenantId, () =>
          useCase.execute(
            { tenantId, userId: TasksHarness.ANA.userId },
            request,
            onText,
          ),
        ),
    };
  }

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
