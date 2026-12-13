import type {
  TenantDirectoryEntry,
  TenantMoveReturn,
  TenantSagaStatus,
  UserRef,
} from '@contracts/platform';
import type { SagaIntervention, SagaType } from '../enums/identifiers.enum.ts';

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

/** What an operator decided for a stopped saga of a tenant, and why. */
export interface InterveneSagaRequest {
  tenantId: string;
  sagaId: string;
  intervention: SagaIntervention;
  reason: string;
}

/** The saga after the intervention. */
export interface SagaInterventionResult {
  sagaId: string;
  status: TenantSagaStatus;
}

/** Answer of `sagas.sagas.get.v1`: the saga, or null when it does not exist. */
export interface SagaLookup {
  saga: SagaSummary | null;
}
