import type {
  TenantDirectoryAck,
  TenantErasure,
  TenantMoveAck,
  TenantMoveRpcs,
  TenantMoveProgress,
  TenantMoveRef,
  TenantMoveReturn,
  TenantMoveVerification,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import type { TenantMoves } from '../application/tenant-moves.ts';

/** Handlers of the move RPCs of a service. */
export interface TenantMoveInternalHandler {
  sync(input: TenantMoveRef): Promise<HandlerResult<TenantMoveProgress>>;
  finalize(
    input: TenantMoveRef,
  ): Promise<HandlerResult<TenantMoveVerification>>;
  abort(input: TenantMoveRef): Promise<HandlerResult<TenantMoveAck>>;
  point(input: TenantMoveRef): Promise<HandlerResult<TenantMoveAck>>;
  unpoint(input: TenantMoveReturn): Promise<HandlerResult<TenantMoveAck>>;
  reopen(input: TenantMoveRef): Promise<HandlerResult<TenantMoveAck>>;
  cleanup(input: TenantMoveRef): Promise<HandlerResult<TenantMoveAck>>;
  erase(input: TenantErasure): Promise<HandlerResult<TenantDirectoryAck>>;
}

/**
 * Builds the handler class for a service's RPCs. Each service has its own RPC ids,
 * so the class is created per service and its methods are marked with `@InternalHandler` for those RPCs.
 */
export class TenantMoveRpcsFactory {
  /**
   * Builds the class that handles the service's move RPCs.
   * @param rpcs Contracts of the move RPCs.
   * @returns The handler class.
   */
  static create(
    rpcs: TenantMoveRpcs,
  ): new (moves: TenantMoves) => TenantMoveInternalHandler {
    class ServiceTenantMoveRpcs implements TenantMoveInternalHandler {
      constructor(private readonly moves: TenantMoves) {}

      async sync(input: TenantMoveRef) {
        return { outcome: RpcOutcome.success(await this.moves.sync(input)) };
      }

      async finalize(input: TenantMoveRef) {
        return {
          outcome: RpcOutcome.success(await this.moves.finalize(input)),
        };
      }

      async abort(input: TenantMoveRef) {
        return { outcome: RpcOutcome.success(await this.moves.abort(input)) };
      }

      async point(input: TenantMoveRef) {
        return { outcome: RpcOutcome.success(await this.moves.point(input)) };
      }

      async unpoint(input: TenantMoveReturn) {
        return {
          outcome: RpcOutcome.success(await this.moves.unpoint(input)),
        };
      }

      async reopen(input: TenantMoveRef) {
        return { outcome: RpcOutcome.success(await this.moves.reopen(input)) };
      }

      async cleanup(input: TenantMoveRef) {
        return {
          outcome: RpcOutcome.success(await this.moves.cleanup(input)),
        };
      }

      async erase(input: TenantErasure) {
        return { outcome: RpcOutcome.success(await this.moves.erase(input)) };
      }
    }
    const handlers: readonly (readonly [
      keyof TenantMoveInternalHandler,
      TenantMoveRpcs[keyof TenantMoveRpcs],
    ])[] = [
      ['sync', rpcs.tenantMoveSync],
      ['finalize', rpcs.tenantMoveFinalize],
      ['abort', rpcs.tenantMoveAbort],
      ['point', rpcs.tenantMovePoint],
      ['unpoint', rpcs.tenantMoveUnpoint],
      ['reopen', rpcs.tenantMoveReopen],
      ['cleanup', rpcs.tenantMoveCleanup],
      ['erase', rpcs.tenantMoveErase],
    ];
    const prototype = ServiceTenantMoveRpcs.prototype;
    for (const [method, call] of handlers) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(call)(prototype, method, descriptor);
      }
    }
    return ServiceTenantMoveRpcs;
  }
}
