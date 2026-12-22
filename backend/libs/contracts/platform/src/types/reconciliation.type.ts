import type {
  ReconciliationExceptionState,
  ReconciliationSide,
} from '../enums/reconciliation.enum.ts';

/** A movement a reconciliation left unmatched, with its owner and resolution. */
export interface ReconciliationException {
  exceptionId: string;
  /** Name of the run that opened it, such as `bank-2026-12`. */
  run: string;
  side: ReconciliationSide;
  movementId: string;
  /** Signed decimal amount of the movement. */
  amount: string;
  currency: string;
  movementDate: string;
  reference: string | null;
  counterparty: string | null;
  state: ReconciliationExceptionState;
  /** Person who works it, `null` while nobody does. */
  ownerId: string | null;
  resolution: string | null;
  /** Person who resolved it, `null` when a later run matched it. */
  resolvedBy: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

/** The open exceptions of a service, oldest first. */
export interface ReconciliationExceptionList {
  exceptions: ReconciliationException[];
}

/** Gives an open exception to a person. */
export interface ReconciliationExceptionAssignment {
  exceptionId: string;
  ownerId: string;
}

/** Closes an open exception with what explains it. */
export interface ReconciliationExceptionResolution {
  exceptionId: string;
  resolvedBy: string;
  resolution: string;
}

/** Whether an assignment or resolution applied: `false` when the exception does not exist or is not open. */
export interface ReconciliationExceptionChange {
  exceptionId: string;
  changed: boolean;
}
