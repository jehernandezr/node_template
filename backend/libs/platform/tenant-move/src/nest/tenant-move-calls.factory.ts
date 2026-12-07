import type {
  TenantMoveAck,
  TenantMoveCalls,
  TenantMoveProgress,
  TenantMoveRef,
  TenantMoveReturn,
  TenantMoveVerification,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import type { TenantMoves } from '../application/tenant-moves.ts';

/** Handlers of the move calls of a service. */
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
}

/**
 * Builds the handler class for a service's calls. Each service has its own call ids,
 * so the class is created per service and its methods are marked with `@InternalHandler` for those calls.
 */
export class TenantMoveCallsFactory {
  /**
   * Builds the class that handles the service's move calls.
   * @param calls Contracts of the move calls.
   * @returns The handler class.
   */
  static create(
    calls: TenantMoveCalls,
  ): new (moves: TenantMoves) => TenantMoveInternalHandler {
    class ServiceTenantMoveCalls implements TenantMoveInternalHandler {
      constructor(private readonly moves: TenantMoves) {}

      async sync(input: TenantMoveRef) {
        return { outcome: CallOutcome.success(await this.moves.sync(input)) };
      }

      async finalize(input: TenantMoveRef) {
        return {
          outcome: CallOutcome.success(await this.moves.finalize(input)),
        };
      }

      async abort(input: TenantMoveRef) {
        return { outcome: CallOutcome.success(await this.moves.abort(input)) };
      }

      async point(input: TenantMoveRef) {
        return { outcome: CallOutcome.success(await this.moves.point(input)) };
      }

      async unpoint(input: TenantMoveReturn) {
        return {
          outcome: CallOutcome.success(await this.moves.unpoint(input)),
        };
      }

      async reopen(input: TenantMoveRef) {
        return { outcome: CallOutcome.success(await this.moves.reopen(input)) };
      }

      async cleanup(input: TenantMoveRef) {
        return {
          outcome: CallOutcome.success(await this.moves.cleanup(input)),
        };
      }
    }
    const handlers: readonly (readonly [
      keyof TenantMoveInternalHandler,
      TenantMoveCalls[keyof TenantMoveCalls],
    ])[] = [
      ['sync', calls.tenantMoveSync],
      ['finalize', calls.tenantMoveFinalize],
      ['abort', calls.tenantMoveAbort],
      ['point', calls.tenantMovePoint],
      ['unpoint', calls.tenantMoveUnpoint],
      ['reopen', calls.tenantMoveReopen],
      ['cleanup', calls.tenantMoveCleanup],
    ];
    const prototype = ServiceTenantMoveCalls.prototype;
    for (const [method, call] of handlers) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(call)(prototype, method, descriptor);
      }
    }
    return ServiceTenantMoveCalls;
  }
}
