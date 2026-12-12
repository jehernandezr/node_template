import { Module, type DynamicModule } from '@nestjs/common';
import type {
  RpcDefinition,
  TenantDirectoryDescription,
  TenantDirectoryDescriptionSchema,
  TenantDirectoryRef,
  TenantDirectoryRefSchema,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { DirectoryStore } from '@platform/sharding';
import { TenantPlacements } from '../directory/tenant-placements.ts';

/** The describe RPC of a service's tenant directory, from `defineTenantDirectoryDescribeRpc`. */
export type TenantDirectoryDescribeRpc = RpcDefinition<
  typeof TenantDirectoryRefSchema,
  typeof TenantDirectoryDescriptionSchema
>;

/**
 * Registers the read-only `<service>.tenant-directory.describe.v1` call of a service, answered from the
 * `DirectoryStore` the `@platform/service` runtime mounts as a global. Each service has its own RPC id, so the
 * handler class is built per service.
 */
@Module({})
export class TenantDirectoryDescribeModule {
  /**
   * Registers the describe RPC of a service.
   * @param call The RPC, from `defineTenantDirectoryDescribeRpc`.
   * @returns The module.
   */
  static forFeature(call: TenantDirectoryDescribeRpc): DynamicModule {
    class ServiceTenantDirectoryDescribe {
      constructor(private readonly placements: TenantPlacements) {}

      async describe(
        input: TenantDirectoryRef,
      ): Promise<HandlerResult<TenantDirectoryDescription>> {
        return {
          outcome: RpcOutcome.success(await this.placements.describe(input)),
        };
      }
    }
    const prototype = ServiceTenantDirectoryDescribe.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'describe');
    if (descriptor !== undefined) {
      InternalHandler(call)(prototype, 'describe', descriptor);
    }
    return {
      module: TenantDirectoryDescribeModule,
      providers: [
        {
          provide: TenantPlacements,
          useFactory: (directory: DirectoryStore) =>
            new TenantPlacements(directory),
          inject: [DirectoryStore],
        },
        {
          provide: ServiceTenantDirectoryDescribe,
          useFactory: (placements: TenantPlacements) =>
            new ServiceTenantDirectoryDescribe(placements),
          inject: [TenantPlacements],
        },
      ],
    };
  }
}
