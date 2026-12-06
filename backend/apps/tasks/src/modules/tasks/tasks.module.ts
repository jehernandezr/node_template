import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { RepositoryKit } from '@platform/persistence';
import { SearchIndex, SearchIndexFactory } from '@platform/search';
import { CreateTaskUseCase } from './application/create-task.use-case.js';
import { DeleteTaskUseCase } from './application/delete-task.use-case.js';
import { GetTaskUseCase } from './application/get-task.use-case.js';
import { ListTaskChangesUseCase } from './application/list-task-changes.use-case.js';
import { ListTasksUseCase } from './application/list-tasks.use-case.js';
import { TaskCursors } from './application/task-cursors.js';
import { PurgeDeletedTasksJob } from './handlers/purge-deleted-tasks.job.js';
import { PurgeErasedAuthorsJob } from './handlers/purge-erased-authors.job.js';
import { UpdateTaskUseCase } from './application/update-task.use-case.js';
import { TaskMaintenance } from './ports/task-maintenance.js';
import { TaskRepository } from './ports/task.repository.js';
import { TaskSearch } from './ports/task-search.js';
import { PlatformTaskSearch } from './adapters/platform-task-search.js';
import { TaskEntity } from './adapters/entities/task.entity.js';
import { TypeOrmTaskMaintenance } from './adapters/typeorm-task-maintenance.js';
import { TypeOrmTaskRepository } from './adapters/typeorm-task.repository.js';
import { TasksController } from './handlers/tasks.controller.js';
import { TasksSettings } from '../../tasks.settings.js';
import { EraseUserFromTasksUseCase } from './application/erase-user-from-tasks.use-case.js';
import { PurgeDeletedTasksUseCase } from './application/purge-deleted-tasks.use-case.js';
import { PurgeErasedAuthorsUseCase } from './application/purge-erased-authors.use-case.js';
import { RestoreUserInTasksUseCase } from './application/restore-user-in-tasks.use-case.js';
import { TasksInternalHandler } from './handlers/tasks.internal.js';
import { taskModuleShardMigrations } from './adapters/migrations/index.js';
import { TasksTenantMoveManifest } from './adapters/tasks-tenant-move.manifest.js';

/** Tenant tasks: routes, internal calls, search, events and the purge of deleted ones. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [TaskEntity],
    }),
  ],
  controllers: [TasksController],
  providers: [
    TasksSettings,
    { provide: TaskRepository, useClass: TypeOrmTaskRepository },
    { provide: TaskMaintenance, useClass: TypeOrmTaskMaintenance },
    {
      provide: SearchIndex,
      useFactory: (factory: SearchIndexFactory, kit: RepositoryKit) =>
        factory.create(kit),
      inject: [SearchIndexFactory, RepositoryKit],
    },
    { provide: TaskSearch, useClass: PlatformTaskSearch },
    TaskCursors,
    ListTasksUseCase,
    GetTaskUseCase,
    CreateTaskUseCase,
    UpdateTaskUseCase,
    DeleteTaskUseCase,
    ListTaskChangesUseCase,
    PurgeDeletedTasksJob,
    PurgeErasedAuthorsJob,
    EraseUserFromTasksUseCase,
    PurgeDeletedTasksUseCase,
    PurgeErasedAuthorsUseCase,
    RestoreUserInTasksUseCase,
    TasksInternalHandler,
  ],
})
export class TasksModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = taskModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new TasksTenantMoveManifest();
}
