import { Injectable } from '@nestjs/common';
import {
  backofficeApiContract,
  BackofficeApiFeatureFlagRpcs,
  type ServiceFeatureFlags,
} from '@contracts/backoffice-api';
import {
  agreementsContract,
  AgreementsFeatureFlagRpcs,
} from '@contracts/agreements';
import { billingContract, BillingFeatureFlagRpcs } from '@contracts/billing';
import { filesContract, FilesFeatureFlagRpcs } from '@contracts/files';
import { identityContract, IdentityFeatureFlagRpcs } from '@contracts/identity';
import {
  notificationsContract,
  NotificationsFeatureFlagRpcs,
} from '@contracts/notifications';
import type {
  FeatureFlagChangeResult,
  FeatureFlagRpcs,
  FeatureFlagRule,
} from '@contracts/platform';
import { reportsContract, ReportsFeatureFlagRpcs } from '@contracts/reports';
import { sagasContract, SagasFeatureFlagRpcs } from '@contracts/sagas';
import { tasksContract, TasksFeatureFlagRpcs } from '@contracts/tasks';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind, type RpcOutcome } from '@platform/primitives';
import { UnknownServiceError } from '../../../shared/errors/unknown-service.error.ts';
import { ServiceFlags } from '../ports/service-flags.ts';

/**
 * `ServiceFlags` over the `<service>.flags.*` calls every service answers from its runtime; those of backoffice-api go
 * through its own process router.
 */
@Injectable()
export class InternalServiceFlags extends ServiceFlags {
  private static readonly SERVICES: ReadonlyMap<string, FeatureFlagRpcs> =
    new Map([
      [identityContract.service, IdentityFeatureFlagRpcs],
      [billingContract.service, BillingFeatureFlagRpcs],
      [notificationsContract.service, NotificationsFeatureFlagRpcs],
      [reportsContract.service, ReportsFeatureFlagRpcs],
      [tasksContract.service, TasksFeatureFlagRpcs],
      [sagasContract.service, SagasFeatureFlagRpcs],
      [filesContract.service, FilesFeatureFlagRpcs],
      [agreementsContract.service, AgreementsFeatureFlagRpcs],
      [backofficeApiContract.service, BackofficeApiFeatureFlagRpcs],
    ]);

  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc ServiceFlags.flags} */
  override async flags(service: string): Promise<ServiceFeatureFlags> {
    const rpc = this.rpcsOf(service).featureFlagsList;
    const list = InternalServiceFlags.answerOf(
      rpc.id,
      await this.client.call(rpc, {}, this.options()),
    );
    return { service, ...list };
  }

  /** {@inheritDoc ServiceFlags.put} */
  override async put(
    service: string,
    rule: FeatureFlagRule,
  ): Promise<FeatureFlagChangeResult> {
    const rpc = this.rpcsOf(service).featureFlagPut;
    return InternalServiceFlags.answerOf(
      rpc.id,
      await this.client.call(rpc, rule, this.options()),
    );
  }

  /** {@inheritDoc ServiceFlags.remove} */
  override async remove(
    service: string,
    flag: string,
  ): Promise<FeatureFlagChangeResult> {
    const rpc = this.rpcsOf(service).featureFlagRemove;
    return InternalServiceFlags.answerOf(
      rpc.id,
      await this.client.call(rpc, { flag }, this.options()),
    );
  }

  private options(): { idempotencyKey: string } {
    return { idempotencyKey: this.ids.next().toString() };
  }

  private rpcsOf(service: string): FeatureFlagRpcs {
    const rpcs = InternalServiceFlags.SERVICES.get(service);
    if (rpcs === undefined) {
      throw new UnknownServiceError(service);
    }
    return rpcs;
  }

  private static answerOf<T>(rpcId: string, outcome: RpcOutcome<T>): T {
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpcId, outcome.kind);
    }
    return outcome.value;
  }
}
