import { GetCustomerPermissionsRpc } from '@contracts/identity';
import {
  AuthenticationError,
  CustomerGrantSource,
  type CustomerGrant,
} from '@platform/auth';
import type { InternalClient } from '@platform/internal-api';
import type { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';

/** A customer's permissions requested from identity through the internal API, for the services that are not identity. */
export class InternalCustomerGrantSource extends CustomerGrantSource {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws AuthenticationError `stateUnavailable` if identity does not respond with the permissions. */
  override async fetch(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerGrant> {
    const outcome = await this.client.call(
      GetCustomerPermissionsRpc,
      { tenantId, customerId },
      { idempotencyKey: this.ids.next().toString(), tenantId },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw AuthenticationError.stateUnavailable(outcome);
    }
    return { permissions: outcome.value.permissions };
  }
}
