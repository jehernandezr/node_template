import { Injectable } from '@nestjs/common';
import type { ServiceReconciliationExceptions } from '@contracts/backoffice-api';
import {
  billingContract,
  BillingReconciliationRpcs,
  ReconcilePaymentsRpc,
  type ReconcilePaymentsInput,
  type ReconcilePaymentsResult,
} from '@contracts/billing';
import type {
  ReconciliationExceptionChange,
  ReconciliationRpcs,
} from '@contracts/platform';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { UnknownServiceError } from '../../../shared/errors/unknown-service.error.ts';
import { ServiceReconciliation } from '../ports/service-reconciliation.ts';

/**
 * `ServiceReconciliation` over the `<service>.reconciliation.*` calls of the services that declare them. A service
 * that starts reconciling is added to `SERVICES`.
 */
@Injectable()
export class InternalServiceReconciliation extends ServiceReconciliation {
  private static readonly SERVICES: ReadonlyMap<string, ReconciliationRpcs> =
    new Map([[billingContract.service, BillingReconciliationRpcs]]);

  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc ServiceReconciliation.exceptions} */
  override exceptions(): Promise<ServiceReconciliationExceptions[]> {
    return Promise.all(
      [...InternalServiceReconciliation.SERVICES].map(
        async ([service, rpcs]) => {
          const outcome = await this.client.call(
            rpcs.reconciliationExceptionsList,
            {},
            this.options(),
          );
          return outcome.kind === RpcOutcomeKind.Success
            ? {
                service,
                available: true,
                exceptions: outcome.value.exceptions,
              }
            : { service, available: false, exceptions: [] };
        },
      ),
    );
  }

  /** {@inheritDoc ServiceReconciliation.assign} */
  override async assign(
    service: string,
    exceptionId: string,
    ownerId: string,
  ): Promise<ReconciliationExceptionChange> {
    const rpc = this.rpcsOf(service).reconciliationExceptionAssign;
    const outcome = await this.client.call(
      rpc,
      { exceptionId, ownerId },
      this.options(),
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc ServiceReconciliation.resolve} */
  override async resolve(
    service: string,
    exceptionId: string,
    resolvedBy: string,
    resolution: string,
  ): Promise<ReconciliationExceptionChange> {
    const rpc = this.rpcsOf(service).reconciliationExceptionResolve;
    const outcome = await this.client.call(
      rpc,
      { exceptionId, resolvedBy, resolution },
      this.options(),
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc ServiceReconciliation.reconcilePayments} */
  override async reconcilePayments(
    report: ReconcilePaymentsInput,
  ): Promise<ReconcilePaymentsResult> {
    const outcome = await this.client.call(
      ReconcilePaymentsRpc,
      report,
      this.options(),
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(ReconcilePaymentsRpc.id, outcome.kind);
    }
    return outcome.value;
  }

  private options(): { idempotencyKey: string } {
    return { idempotencyKey: this.ids.next().toString() };
  }

  private rpcsOf(service: string): ReconciliationRpcs {
    const rpcs = InternalServiceReconciliation.SERVICES.get(service);
    if (rpcs === undefined) {
      throw new UnknownServiceError(service);
    }
    return rpcs;
  }
}
