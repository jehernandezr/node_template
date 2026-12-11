import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  tasksContract,
  TasksTenantDirectoryDescribeCall,
  TasksTenantSagasCall,
  TasksTenantDirectoryCalls,
  TasksTenantMoveCalls,
} from '@contracts/tasks';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { QuotasModule } from '@platform/quotas/nest';
import { SearchModule } from '@platform/search/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantSagasModule } from '@platform/saga/nest';
import { TASKS_ERROR_CATALOGS } from './shared/constants/tasks-error-catalogs.constants.ts';
import { TasksModule } from './modules/tasks/tasks.module.ts';
// generated:modules:imports

/** Root module of tasks: the tasks of each tenant, their search and its internal calls over the platform runtime. */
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
      calls: TasksTenantMoveCalls,
      manifests: [
        TasksModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(TasksTenantDirectoryDescribeCall),
    TenantSagasModule.forFeature(TasksTenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: tasksContract.service,
      manifests: [
        TasksModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      calls: TasksTenantDirectoryCalls,
    }),
    // generated:modules
  ],
})
export class TasksServiceModule {}
