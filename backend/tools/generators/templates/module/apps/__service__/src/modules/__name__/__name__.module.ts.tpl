import { Module } from '@nestjs/common';
import { __Name__Facade } from './application/__name__.facade.ts';
import { Local__Name__Facade } from './application/local-__name__.facade.ts';
import { __Name__TenantMoveManifest } from './adapters/__name__-tenant-move.manifest.ts';
import { __nameCamel__ModuleShardMigrations } from './adapters/migrations/index.ts';

/** __name__ module: exposes its facade to the other modules of the service. */
@Module({
  providers: [{ provide: __Name__Facade, useClass: Local__Name__Facade }],
  exports: [__Name__Facade],
})
export class __Name__Module {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = __nameCamel__ModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new __Name__TenantMoveManifest();
}
