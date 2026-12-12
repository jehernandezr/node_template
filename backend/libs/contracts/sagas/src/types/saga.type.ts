import type {
  TenantDirectoryEntry,
  TenantMoveReturn,
  TenantSagaStatus,
  UserRef,
} from '@contracts/platform';
import type { SagaType } from '../enums/identifiers.enum.ts';

/** What tenant onboarding needs to create, place, bill, activate and welcome a tenant. */
export interface TenantOnboardingState {
  tenantId: string;
  slug: string;
  name: string;
  region: string;
  owner: UserRef;
  /** Id of the welcome notification, fixed at start so a retry does not duplicate it. */
  welcomeId: string;
  /** The placement identity chose, which the other services record in their directories. */
  directory: TenantDirectoryEntry;
}

/** The user whose account is deleted. */
export interface DeleteAccountState {
  user: UserRef;
}

/** The move and where the tenant lived before it. */
export type MoveTenantState = TenantMoveReturn;

/** Start of the onboarding of a tenant. */
export interface TenantOnboardingStart {
  type: SagaType.TenantOnboarding;
  state: TenantOnboardingState;
}

/** Start of the deletion of an account. */
export interface DeleteAccountStart {
  type: SagaType.DeleteAccount;
  state: DeleteAccountState;
}

/** Start of the move of a tenant. */
export interface MoveTenantStart {
  type: SagaType.MoveTenant;
  state: MoveTenantState;
}

/** One saga type with its initial state. */
export type SagaStart =
  TenantOnboardingStart | DeleteAccountStart | MoveTenantStart;

/** Payload of `sagas.saga.start.v1`: the saga to start and who starts it. */
export interface StartSagaPayload {
  /** Id of the saga, a UUIDv7 the starter generates: starting it again with the same id changes nothing. */
  sagaId: string;
  /** Tenant the saga acts for. */
  tenantId: string;
  /** Who requested it: only they read its status. */
  requestedBy: string;
  /** Budget from the start, which can only shorten the saga's lifetime. */
  deadlineMs?: number;
  /** Type and initial state of the saga. */
  saga: SagaStart;
}

/** Query of one saga by its id. */
export interface GetSagaRequest {
  sagaId: string;
}

/** Status of a saga as its requester sees it. */
export interface SagaSummary {
  sagaId: string;
  type: SagaType;
  status: TenantSagaStatus;
  startedAt: string;
  /** Instant it finished; null while it can still change something. */
  finishedAt: string | null;
}

/** Answer of `sagas.sagas.get.v1`: the saga, or null when it does not exist. */
export interface SagaLookup {
  saga: SagaSummary | null;
}
