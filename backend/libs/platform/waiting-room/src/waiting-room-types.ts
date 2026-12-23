/**
 * A room in front of a sale: from `opensAt` it admits `initialAdmissions` visitors at once and then `admitPerSecond`,
 * the rate the backend behind it can take. An admitted visitor gets a pass valid for `passTtlMs`.
 */
export interface WaitingRoomSpec {
  readonly roomId: string;
  readonly opensAt: Date;
  readonly initialAdmissions: number;
  readonly admitPerSecond: number;
  readonly passTtlMs: number;
}

/** A visitor's place in line, with the signed token they show to check it. */
export interface QueueTicket {
  readonly roomId: string;
  readonly visitorId: string;
  readonly place: number;
  readonly token: string;
}

/** Where a ticket stands: admitted with a pass, or waiting with the visitors ahead and an estimate. */
export interface QueueStatus {
  readonly admitted: boolean;
  readonly ahead: number;
  readonly waitMs: number;
  readonly pass: string | null;
}
