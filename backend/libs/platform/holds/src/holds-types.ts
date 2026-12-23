import type { UnitState } from './unit-state.enum.ts';

/** A buyer asks to hold some units of a resource, such as seats of a showtime, for a while. */
export interface HoldRequest {
  readonly resource: string;
  readonly units: readonly string[];
  readonly holderId: string;
  readonly ttlMs: number;
}

/** Units held by a buyer until `expiresAt`. */
export interface Hold {
  readonly resource: string;
  readonly units: readonly string[];
  readonly holderId: string;
  readonly expiresAt: Date;
}

/** A buyer confirms its hold for an owner record, such as the booking that paid for the seats. */
export interface HoldConfirmation {
  readonly resource: string;
  readonly units: readonly string[];
  readonly holderId: string;
  readonly ownerRef: string;
}

/** The state of one unit, with who holds or owns it. */
export interface UnitAvailability {
  readonly unit: string;
  readonly state: UnitState;
  readonly by: string | null;
}
