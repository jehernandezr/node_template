import { Module, type DynamicModule } from '@nestjs/common';
import {
  ReconciliationExceptionState,
  ReconciliationLimits,
  ReconciliationSide,
  defineReconciliationRpcs,
  type ReconciliationException as ExceptionView,
  type ReconciliationExceptionAssignment,
  type ReconciliationExceptionChange,
  type ReconciliationExceptionList,
  type ReconciliationExceptionResolution,
  type RpcDefinition,
  type ServiceContract,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { Clock } from '@platform/kernel';
import { RpcOutcome } from '@platform/primitives';
import {
  ExceptionStatus,
  MovementSide,
  ReconciliationExceptions,
  type ReconciliationException,
} from '@platform/reconciliation';

/**
 * Answers the `<service>.reconciliation.exceptions-{list,assign,resolve}.v1` calls of a service from its
 * `ReconciliationExceptions`, when its contract declares them with `defineReconciliationRpcs`. A contract without them
 * registers nothing.
 */
@Module({})
export class ReconciliationRpcsModule {
  private static readonly SIDES: Readonly<
    Record<MovementSide, ReconciliationSide>
  > = {
    [MovementSide.Internal]: ReconciliationSide.Internal,
    [MovementSide.External]: ReconciliationSide.External,
  };

  private static readonly STATES: Readonly<
    Record<ExceptionStatus, ReconciliationExceptionState>
  > = {
    [ExceptionStatus.Open]: ReconciliationExceptionState.Open,
    [ExceptionStatus.Resolved]: ReconciliationExceptionState.Resolved,
  };

  /**
   * Registers the reconciliation RPCs the contract declares.
   * @param contract Contract of the service.
   * @returns The module.
   */
  static forContract(contract: ServiceContract): DynamicModule {
    const declared = new Set(
      Object.values(contract.rpcs).map((rpc: RpcDefinition) => rpc.id),
    );
    const rpcs = defineReconciliationRpcs(contract.service);
    if (!Object.values(rpcs).every((rpc) => declared.has(rpc.id))) {
      return { module: ReconciliationRpcsModule };
    }

    class ServiceReconciliationRpcs {
      constructor(
        private readonly exceptions: ReconciliationExceptions,
        private readonly clock: Clock,
      ) {}

      async list(): Promise<HandlerResult<ReconciliationExceptionList>> {
        const open = await this.exceptions.open(
          ReconciliationLimits.maxExceptions,
        );
        return {
          outcome: RpcOutcome.success({
            exceptions: open.map((exception) =>
              ReconciliationRpcsModule.view(exception),
            ),
          }),
        };
      }

      async assign(
        input: ReconciliationExceptionAssignment,
      ): Promise<HandlerResult<ReconciliationExceptionChange>> {
        const changed = await this.exceptions.assign(
          input.exceptionId,
          input.ownerId,
        );
        return {
          outcome: RpcOutcome.success({
            exceptionId: input.exceptionId,
            changed,
          }),
        };
      }

      async resolve(
        input: ReconciliationExceptionResolution,
      ): Promise<HandlerResult<ReconciliationExceptionChange>> {
        const changed = await this.exceptions.resolve(
          input.exceptionId,
          input.resolvedBy,
          input.resolution,
          this.clock.now(),
        );
        return {
          outcome: RpcOutcome.success({
            exceptionId: input.exceptionId,
            changed,
          }),
        };
      }
    }

    const prototype = ServiceReconciliationRpcs.prototype;
    for (const [method, rpc] of [
      ['list', rpcs.reconciliationExceptionsList],
      ['assign', rpcs.reconciliationExceptionAssign],
      ['resolve', rpcs.reconciliationExceptionResolve],
    ] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(rpc)(prototype, method, descriptor);
      }
    }
    return {
      module: ReconciliationRpcsModule,
      providers: [
        {
          provide: ServiceReconciliationRpcs,
          useFactory: (exceptions: ReconciliationExceptions, clock: Clock) =>
            new ServiceReconciliationRpcs(exceptions, clock),
          inject: [ReconciliationExceptions, Clock],
        },
      ],
    };
  }

  private static view(exception: ReconciliationException): ExceptionView {
    const movement = exception.movement;
    return {
      exceptionId: exception.exceptionId,
      run: exception.run,
      side: ReconciliationRpcsModule.SIDES[exception.side],
      movementId: movement.movementId,
      amount: movement.amount.toString(),
      currency: movement.currency,
      movementDate: movement.date.toISOString(),
      reference: movement.reference,
      counterparty: movement.counterparty,
      state: ReconciliationRpcsModule.STATES[exception.status],
      ownerId: exception.ownerId,
      resolution: exception.resolution,
      resolvedBy: exception.resolvedBy,
      createdAt: exception.createdAt.toISOString(),
      resolvedAt: exception.resolvedAt?.toISOString() ?? null,
    };
  }
}
