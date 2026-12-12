import type {
  TenantDirectoryAck,
  TenantDirectoryEntry,
  TenantDirectoryRpcs,
  TenantDirectoryRef,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import type { TenantDirectoryEntries } from '../directory/tenant-directory-entries.ts';

/** Handlers of the two tenant directory RPCs of a service. */
export interface TenantDirectoryInternalHandler {
  place(
    input: TenantDirectoryEntry,
  ): Promise<HandlerResult<TenantDirectoryAck>>;
  remove(input: TenantDirectoryRef): Promise<HandlerResult<TenantDirectoryAck>>;
}

/**
 * Builds the handler class for a service's RPCs. Each service has its own RPC ids,
 * so the class is created per service and its methods are marked with `@InternalHandler` for those RPCs.
 */
export class TenantDirectoryRpcsFactory {
  /**
   * Builds the class that handles the service's directory RPCs.
   * @param rpcs Contracts of the directory RPCs.
   * @returns The handler class.
   */
  static create(
    rpcs: TenantDirectoryRpcs,
  ): new (entries: TenantDirectoryEntries) => TenantDirectoryInternalHandler {
    class ServiceTenantDirectoryRpcs implements TenantDirectoryInternalHandler {
      constructor(private readonly entries: TenantDirectoryEntries) {}

      async place(input: TenantDirectoryEntry) {
        return {
          outcome: RpcOutcome.success(await this.entries.place(input)),
        };
      }

      async remove(input: TenantDirectoryRef) {
        return {
          outcome: RpcOutcome.success(await this.entries.remove(input)),
        };
      }
    }
    const handlers: readonly (readonly [
      keyof TenantDirectoryInternalHandler,
      TenantDirectoryRpcs[keyof TenantDirectoryRpcs],
    ])[] = [
      ['place', rpcs.tenantDirectoryPlace],
      ['remove', rpcs.tenantDirectoryRemove],
    ];
    const prototype = ServiceTenantDirectoryRpcs.prototype;
    for (const [method, call] of handlers) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(call)(prototype, method, descriptor);
      }
    }
    return ServiceTenantDirectoryRpcs;
  }
}
