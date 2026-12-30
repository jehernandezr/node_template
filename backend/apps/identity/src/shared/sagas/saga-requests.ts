import type { SagaType } from '@contracts/sagas';
import type { DeleteAccountState } from './delete-account/delete-account.saga.ts';
import type { DeleteTenantState } from './delete-tenant/delete-tenant.saga.ts';
import type { MoveTenantState } from './move-tenant/move-tenant.saga.ts';
import type { TenantOnboardingState } from './tenant-onboarding/tenant-onboarding.saga.ts';

/** One of identity's sagas with its initial state. */
export type IdentitySagaStart =
  | { type: SagaType.TenantOnboarding; state: TenantOnboardingState }
  | { type: SagaType.DeleteAccount; state: DeleteAccountState }
  | { type: SagaType.MoveTenant; state: MoveTenantState }
  | { type: SagaType.DeleteTenant; state: DeleteTenantState };

/** A saga to start: its id, tenant, requester, deadline, type and initial state. */
export interface SagaStartRequest {
  /** Id of the saga, a UUIDv7 the caller generates: starting it again with the same id changes nothing. */
  sagaId: string;
  /** Tenant the saga acts for. */
  tenantId: string;
  /** Who requested it: only they read its status. */
  requestedBy: string;
  /** Budget from the start, which can only shorten the saga's lifetime. */
  deadlineMs?: number;
  saga: IdentitySagaStart;
}

/** The sagas identity runs, and how it follows them. */
export abstract class SagaRequests {
  /**
   * Starts a saga once the open transaction commits, or right away outside one; a second start with the same saga
   * id changes nothing.
   * @param start Type, id, tenant, requester and initial state.
   */
  abstract start(start: SagaStartRequest): Promise<void>;

  /**
   * Whether a saga can still change something: it runs, waits for a retry, compensates or asks for a person. A saga
   * that never started is not in progress.
   * @param sagaId Saga to check.
   * @returns `true` when in progress.
   */
  abstract isUnsettled(sagaId: string): Promise<boolean>;
}
