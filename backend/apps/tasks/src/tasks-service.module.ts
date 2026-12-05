import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  tasksContract,
  TasksTenantDirectoryOperations,
  TasksTenantMoveOperations,
} from '@contracts/tasks';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { QuotasModule } from '@platform/quotas/nest';
import { SearchModule } from '@platform/search/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TASKS_ERROR_CATALOGS } from './shared/constants/tasks-error-catalogs.constants.js';
import { TasksModule } from './modules/tasks/tasks.module.js';
// generated:modules:imports

/** Root module of tasks: the tasks of each tenant, their search and its internal operations over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    SearchModule.forRoot(),
    HttpModule.forRoot({
      contract: tasksContract,
      catalogs: TASKS_ERROR_CATALOGS,
    }),
    ValkeyMeteringModule,
    MeteringModule.forRoot({
      service: tasksContract.service,
      counters: ValkeyUsageCounterStore,
    }),
    QuotasModule,
    TasksModule,
    TenantMoveModule.forFeature({
      operations: TasksTenantMoveOperations,
      manifests: [
        TasksModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryModule.forFeature({
      service: tasksContract.service,
      manifests: [
        TasksModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      operations: TasksTenantDirectoryOperations,
    }),
    // generated:modules
  ],
})
export class TasksServiceModule {}
