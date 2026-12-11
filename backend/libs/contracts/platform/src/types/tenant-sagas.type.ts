import type { TenantSagaDirection } from '../enums/tenant-saga-direction.enum.ts';
import type { TenantSagaStatus } from '../enums/tenant-saga-status.enum.ts';

/** An unfinished saga of a tenant: its type, status, current step and last error. */
export interface TenantSaga {
  sagaId: string;
  type: string;
  status: TenantSagaStatus;
  direction: TenantSagaDirection;
  /** Index of the step it is on. */
  currentStep: number;
  /** Attempts of the current step. */
  attempts: number;
  /** Code of the last error, `null` when the last attempt did not fail. */
  lastErrorCode: string | null;
  startedAt: string;
  updatedAt: string;
}

/** The unfinished sagas of a tenant in one service, newest first. */
export interface TenantSagas {
  tenantId: string;
  sagas: TenantSaga[];
}
