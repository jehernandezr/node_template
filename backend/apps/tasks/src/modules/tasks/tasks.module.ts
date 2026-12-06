import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { RepositoryKit } from '@platform/persistence';
import { SearchIndex, SearchIndexFactory } from '@platform/search';
import { CreateTaskUseCase } from './application/create-task.use-case.ts';
import { DeleteTaskUseCase } from './application/delete-task.use-case.ts';
import { GetTaskUseCase } from './application/get-task.use-case.ts';
import { ListTaskChangesUseCase } from './application/list-task-changes.use-case.ts';
import { ListTasksUseCase } from './application/list-tasks.use-case.ts';
import { TaskCursors } from './application/task-cursors.ts';
import { PurgeDeletedTasksJob } from './handlers/purge-deleted-tasks.job.ts';
import { PurgeErasedAuthorsJob } from './handlers/purge-erased-authors.job.ts';
import { UpdateTaskUseCase } from './application/update-task.use-case.ts';
import { TaskMaintenance } from './ports/task-maintenance.ts';
import { TaskRepository } from './ports/task.repository.ts';
import { TaskSearch } from './ports/task-search.ts';
import { PlatformTaskSearch } from './adapters/platform-task-search.ts';
import { TaskEntity } from './adapters/entities/task.entity.ts';
import { TypeOrmTaskMaintenance } from './adapters/typeorm-task-maintenance.ts';
import { TypeOrmTaskRepository } from './adapters/typeorm-task.repository.ts';
import { TasksController } from './handlers/tasks.controller.ts';
import { TasksSettings } from '../../tasks.settings.ts';
import { EraseUserFromTasksUseCase } from './application/erase-user-from-tasks.use-case.ts';
import { PurgeDeletedTasksUseCase } from './application/purge-deleted-tasks.use-case.ts';
import { PurgeErasedAuthorsUseCase } from './application/purge-erased-authors.use-case.ts';
import { RestoreUserInTasksUseCase } from './application/restore-user-in-tasks.use-case.ts';
import { TasksInternalHandler } from './handlers/tasks.internal.ts';
import { taskModuleShardMigrations } from './adapters/migrations/index.ts';
import { TasksTenantMoveManifest } from './adapters/tasks-tenant-move.manifest.ts';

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
