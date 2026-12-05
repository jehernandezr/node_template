import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { RepositoryKit } from '@platform/persistence';
import { SearchIndex, SearchIndexFactory } from '@platform/search';
import { ShardKey } from '@platform/sharding';
import { CreateTaskUseCase } from './application/use-cases/create-task.use-case.js';
import { DeleteTaskUseCase } from './application/use-cases/delete-task.use-case.js';
import { GetTaskQuery } from './application/queries/get-task.query.js';
import { ListTaskChangesQuery } from './application/queries/list-task-changes.query.js';
import { ListTasksQuery } from './application/queries/list-tasks.query.js';
import { TaskCursors } from './application/task-cursors.js';
import { PurgeDeletedTasksJob } from './handlers/jobs/purge-deleted-tasks.job.js';
import { UpdateTaskUseCase } from './application/use-cases/update-task.use-case.js';
import { TaskMaintenance } from './domain/ports/task-maintenance.js';
import { TaskRepository } from './domain/ports/task.repository.js';
import { TaskSearch } from './domain/ports/task-search.js';
import { PlatformTaskSearch } from './adapters/search/platform-task-search.js';
import { TaskEntity } from './adapters/persistence/entities/task.entity.js';
import { TypeOrmTaskMaintenance } from './adapters/persistence/typeorm-task-maintenance.js';
import { TypeOrmTaskRepository } from './adapters/persistence/typeorm-task.repository.js';
import { TasksController } from './handlers/http/tasks.controller.js';
import { TasksSettings } from '../../tasks.settings.js';
import { EraseUserFromTasksUseCase } from './application/use-cases/erase-user-from-tasks.use-case.js';
import { PurgeDeletedTasksUseCase } from './application/use-cases/purge-deleted-tasks.use-case.js';
import { TasksInternalOperations } from './handlers/internal/tasks.internal-operations.js';
import { taskModuleShardMigrations } from './adapters/persistence/migrations/index.js';
import { TasksTenantMoveManifest } from './adapters/persistence/tasks-tenant-move.manifest.js';

/** Tenant tasks: routes, internal operations, search, events and the purge of deleted ones. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [TaskEntity],
      sharding: { key: ShardKey.Tenant },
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
    ListTasksQuery,
    GetTaskQuery,
    CreateTaskUseCase,
    UpdateTaskUseCase,
    DeleteTaskUseCase,
    ListTaskChangesQuery,
    PurgeDeletedTasksJob,
    EraseUserFromTasksUseCase,
    PurgeDeletedTasksUseCase,
    TasksInternalOperations,
  ],
})
export class TasksModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = taskModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new TasksTenantMoveManifest();
}
