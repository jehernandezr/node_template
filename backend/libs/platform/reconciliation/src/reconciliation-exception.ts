import type { ExceptionStatus } from './exception-status.enum.ts';
import type { MovementSide } from './movement-side.enum.ts';
import type { Movement } from './movement.ts';

/** A movement a run left unmatched, with the person who owns it and how it was resolved. */
export interface ReconciliationException {
  readonly exceptionId: string;
  /** Name of the run, such as `bank-2026-12` or `gateway-2026-12-22`; running it again updates its exceptions. */
  readonly run: string;
  readonly side: MovementSide;
  readonly movement: Movement;
  readonly status: ExceptionStatus;
  readonly ownerId: string | null;
  readonly resolution: string | null;
  /** Who resolved it; null when a later run matched the movement. */
  readonly resolvedBy: string | null;
  readonly createdAt: Date;
  readonly resolvedAt: Date | null;
}
