import type {
  TenantDirectoryAck,
  TenantDirectoryEntry,
  TenantDirectoryCalls,
  TenantDirectoryRef,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import type { TenantDirectoryEntries } from '../directory/tenant-directory-entries.js';

/** Handlers of the two tenant directory calls of a service. */
export interface TenantDirectoryInternalHandler {
  place(
    input: TenantDirectoryEntry,
  ): Promise<HandlerResult<TenantDirectoryAck>>;
  remove(input: TenantDirectoryRef): Promise<HandlerResult<TenantDirectoryAck>>;
}

/**
 * Builds the handler class for a service's calls. Each service has its own call ids,
 * so the class is created per service and its methods are marked with `@InternalHandler` for those calls.
 */
export class TenantDirectoryCallsFactory {
  /**
   * Builds the class that handles the service's directory calls.
   * @param calls Contracts of the directory calls.
   * @returns The handler class.
   */
  static create(
    calls: TenantDirectoryCalls,
  ): new (entries: TenantDirectoryEntries) => TenantDirectoryInternalHandler {
    class ServiceTenantDirectoryCalls implements TenantDirectoryInternalHandler {
      constructor(private readonly entries: TenantDirectoryEntries) {}

      async place(input: TenantDirectoryEntry) {
        return {
          outcome: CallOutcome.success(await this.entries.place(input)),
        };
      }

      async remove(input: TenantDirectoryRef) {
        return {
          outcome: CallOutcome.success(await this.entries.remove(input)),
        };
      }
    }
    const handlers: readonly (readonly [
      keyof TenantDirectoryInternalHandler,
      TenantDirectoryCalls[keyof TenantDirectoryCalls],
    ])[] = [
      ['place', calls.tenantDirectoryPlace],
      ['remove', calls.tenantDirectoryRemove],
    ];
    const prototype = ServiceTenantDirectoryCalls.prototype;
    for (const [method, call] of handlers) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(call)(prototype, method, descriptor);
      }
    }
    return ServiceTenantDirectoryCalls;
  }
}
