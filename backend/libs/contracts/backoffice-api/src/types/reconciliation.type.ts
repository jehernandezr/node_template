import type { ReconciliationException } from '@contracts/platform';

/** The open reconciliation exceptions of one service, or none when it did not answer. */
export interface ServiceReconciliationExceptions {
  service: string;
  available: boolean;
  exceptions: ReconciliationException[];
}

/** The open reconciliation exceptions of every service that reconciles. */
export interface ReconciliationOverview {
  services: ServiceReconciliationExceptions[];
}

/** Gives an open exception of a service to a person. */
export interface AssignReconciliationExceptionRequest {
  service: string;
  exceptionId: string;
  ownerId: string;
}

/** Closes an open exception of a service with what explains it; the operator is who resolved it. */
export interface ResolveReconciliationExceptionRequest {
  service: string;
  exceptionId: string;
  resolution: string;
}
