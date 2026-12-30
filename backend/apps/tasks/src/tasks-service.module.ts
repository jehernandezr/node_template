import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  tasksContract,
  TasksTenantDirectoryDescribeRpc,
  TasksTenantDirectoryRpcs,
  TasksTenantMoveRpcs,
} from '@contracts/tasks';
import { AiModule } from '@platform/ai/nest';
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
import { TASKS_ERROR_CATALOGS } from './shared/constants/tasks-error-catalogs.constants.ts';
import { MeteredAiUsage } from './modules/tasks/adapters/metered-ai-usage.ts';
import { TasksModule } from './modules/tasks/tasks.module.ts';
// generated:modules:imports

/**
 * Root module of tasks: the tasks of each tenant, their search, the assistant over them and its internal RPCs over the
 * platform runtime.
 */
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
    AiModule.forRoot({ usage: MeteredAiUsage }),
    TasksModule,
    TenantMoveModule.forFeature({
      rpcs: TasksTenantMoveRpcs,
      manifests: [
        TasksModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(TasksTenantDirectoryDescribeRpc),
    TenantDirectoryModule.forFeature({
      service: tasksContract.service,
      manifests: [
        TasksModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      rpcs: TasksTenantDirectoryRpcs,
    }),
    // generated:modules
  ],
})
export class TasksServiceModule {}
