import { Injectable } from '@nestjs/common';
import { TenantSagaStatus } from '@contracts/platform';
import {
  GetSagaCall,
  StartSagaCommand,
  type StartSagaPayload,
} from '@contracts/sagas';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { CallOutcomeKind } from '@platform/primitives';
import { IdentitySettings } from '../../identity.settings.ts';
import { SagasUnavailableError } from '../errors/sagas-unavailable.error.ts';
import { SagaRequests } from './saga-requests.ts';

/**
 * Sends each start under the region's platform tenant, which the sagas service always knows, and reads the status
 * with `sagas.sagas.get.v1`.
 */
@Injectable()
export class PlatformSagaRequests extends SagaRequests {
  private static readonly SETTLED: ReadonlySet<TenantSagaStatus> = new Set([
    TenantSagaStatus.Completed,
    TenantSagaStatus.Compensated,
  ]);

  constructor(
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
    private readonly settings: IdentitySettings,
  ) {
    super();
  }

  override async start(start: StartSagaPayload): Promise<void> {
    const tenantId = this.settings.values.IDENTITY_PLATFORM_TENANT_ID;
    await this.transactions.runInTransaction(async () => {
      await this.bus.send(StartSagaCommand, start, { tenantId });
    });
  }

  override async isUnsettled(sagaId: string): Promise<boolean> {
    const outcome = await this.client.call(
      GetSagaCall,
      { sagaId },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== CallOutcomeKind.Success) {
      throw new SagasUnavailableError(GetSagaCall.id, outcome.kind);
    }
    const saga = outcome.value.saga;
    return saga !== null && !PlatformSagaRequests.SETTLED.has(saga.status);
  }
}
