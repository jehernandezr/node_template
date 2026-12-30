import { createHmac, timingSafeEqual } from 'node:crypto';
import { DurationMs, type Clock } from '@platform/kernel';
import { WaitingRoomError } from './errors/waiting-room-error.ts';
import type { QueueLine } from './queue-line.ts';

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

interface TicketClaims {
  readonly kind: 'ticket';
  readonly room: string;
  readonly visitor: string;
  readonly place: number;
}

interface PassClaims {
  readonly kind: 'pass';
  readonly room: string;
  readonly visitor: string;
  readonly expiresAt: number;
}

/**
 * A virtual queue in front of a flash sale. Joining takes the next place from the shared `QueueLine`; the number of
 * admitted places grows with time at the room's rate, so admission needs no job and every node answers the same. A
 * ticket and a pass are HMAC-signed tokens, so checking one reads nothing; the sale endpoint calls `verifyPass`.
 */
export class WaitingRoom {
  /**
   * @param line The shared line.
   * @param clock Time of admission.
   * @param secret Key that signs tickets and passes; a secret of the service.
   */
  constructor(
    private readonly line: QueueLine,
    private readonly clock: Clock,
    private readonly secret: string,
  ) {}

  /**
   * Puts a visitor in line, or gives back the place they have.
   * @param room The room.
   * @param visitorId The visitor, such as a session or user id.
   * @returns Their ticket.
   */
  async join(room: WaitingRoomSpec, visitorId: string): Promise<QueueTicket> {
    const ttlMs =
      Math.max(room.opensAt.getTime() - this.clock.now().getTime(), 0) +
      DurationMs.Day;
    const place = await this.line.place(room.roomId, visitorId, ttlMs);
    const claims: TicketClaims = {
      kind: 'ticket',
      room: room.roomId,
      visitor: visitorId,
      place,
    };
    return { roomId: room.roomId, visitorId, place, token: this.sign(claims) };
  }

  /**
   * Tells a visitor where they stand, with a pass once their place is admitted.
   * @param room The room.
   * @param token The ticket's token.
   * @returns The status.
   * @throws WaitingRoomError `INVALID_TICKET`.
   */
  check(room: WaitingRoomSpec, token: string): QueueStatus {
    const claims = this.read<TicketClaims>(token, 'ticket');
    if (claims === null || claims.room !== room.roomId) {
      throw WaitingRoomError.invalidTicket(room.roomId);
    }
    const now = this.clock.now();
    const admitted = this.admittedThrough(room, now);
    if (claims.place <= admitted) {
      const pass: PassClaims = {
        kind: 'pass',
        room: room.roomId,
        visitor: claims.visitor,
        expiresAt: now.getTime() + room.passTtlMs,
      };
      return { admitted: true, ahead: 0, waitMs: 0, pass: this.sign(pass) };
    }
    const untilOpen = Math.max(room.opensAt.getTime() - now.getTime(), 0);
    const missing =
      untilOpen > 0
        ? Math.max(claims.place - room.initialAdmissions, 0)
        : claims.place - admitted;
    return {
      admitted: false,
      ahead: claims.place - admitted - 1,
      waitMs: untilOpen + Math.ceil((missing / room.admitPerSecond) * 1000),
      pass: null,
    };
  }

  /**
   * Checks the pass the sale endpoint receives.
   * @param room The room.
   * @param pass The pass.
   * @returns The visitor it admits.
   * @throws WaitingRoomError `INVALID_PASS` or `PASS_EXPIRED`.
   */
  verifyPass(room: WaitingRoomSpec, pass: string): string {
    const claims = this.read<PassClaims>(pass, 'pass');
    if (claims === null || claims.room !== room.roomId) {
      throw WaitingRoomError.invalidPass(room.roomId);
    }
    if (this.clock.now().getTime() >= claims.expiresAt) {
      throw WaitingRoomError.passExpired(room.roomId);
    }
    return claims.visitor;
  }

  /**
   * How many visitors of the room are in line and how many are admitted.
   * @param room The room.
   * @returns Joined and admitted counts.
   */
  async occupancy(
    room: WaitingRoomSpec,
  ): Promise<{ joined: number; admitted: number }> {
    const joined = await this.line.length(room.roomId);
    return {
      joined,
      admitted: Math.min(joined, this.admittedThrough(room, this.clock.now())),
    };
  }

  private admittedThrough(room: WaitingRoomSpec, now: Date): number {
    const elapsed = now.getTime() - room.opensAt.getTime();
    if (elapsed < 0) {
      return 0;
    }
    return (
      room.initialAdmissions +
      Math.floor((elapsed * room.admitPerSecond) / 1000)
    );
  }

  private sign(claims: TicketClaims | PassClaims): string {
    const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return `${body}.${this.mac(body)}`;
  }

  private read<T extends TicketClaims | PassClaims>(
    token: string,
    kind: T['kind'],
  ): T | null {
    const [body, mac] = token.split('.');
    if (body === undefined || mac === undefined) {
      return null;
    }
    const expected = Buffer.from(this.mac(body));
    const received = Buffer.from(mac);
    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return null;
    }
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString()) as T;
    return claims.kind === kind ? claims : null;
  }

  private mac(body: string): string {
    return createHmac('sha256', this.secret).update(body).digest('base64url');
  }
}
