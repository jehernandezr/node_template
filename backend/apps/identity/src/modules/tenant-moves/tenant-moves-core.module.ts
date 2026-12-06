import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { TenantMoveLog } from './ports/tenant-move-log.ts';
import { TenantMoveEntity } from './adapters/entities/tenant-move.entity.ts';
import { TypeOrmTenantMoveLog } from './adapters/typeorm-tenant-move-log.ts';

/** The log of identity's tenant moves, shared by the move calls, their listener and the `MoveTenant` saga steps. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [TenantMoveEntity],
      catalog: true,
    }),
  ],
  providers: [{ provide: TenantMoveLog, useClass: TypeOrmTenantMoveLog }],
  exports: [TenantMoveLog],
})
export class TenantMovesCoreModule {}
