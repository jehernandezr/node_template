import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { WaitingRoomErrorCode } from '../errors/waiting-room-error-code.enum.ts';
import { InMemoryQueueLine } from '../in-memory-queue-line.ts';
import type { WaitingRoomSpec } from '../waiting-room-types.ts';
import { WaitingRoom } from '../waiting-room.ts';

describe('WaitingRoom', () => {
  let clock: FixedClock;
  let room: WaitingRoom;
  let sale: WaitingRoomSpec;

  beforeEach(() => {
    clock = new FixedClock();
    room = new WaitingRoom(new InMemoryQueueLine(), clock, 'room-secret');
    sale = {
      roomId: 'flash-sale',
      opensAt: new Date(clock.now().getTime() + DurationMs.Minute),
      initialAdmissions: 2,
      admitPerSecond: 1,
      passTtlMs: 5 * DurationMs.Minute,
    };
  });

  it('keeps everyone waiting before the sale opens, with the time until their turn', async () => {
    const first = await room.join(sale, 'ana');
    const fourth = await room
      .join(sale, 'dan')
      .then(() => room.join(sale, 'eve'))
      .then(() => room.join(sale, 'fay'));

    expect(room.check(sale, first.token)).toEqual({
      admitted: false,
      ahead: 0,
      waitMs: DurationMs.Minute,
      pass: null,
    });
    expect(room.check(sale, fourth.token)).toMatchObject({
      admitted: false,
      ahead: 3,
      waitMs: DurationMs.Minute + 2000,
    });
  });

  it('admits the first places at opening and one more each second after', async () => {
    const tickets = [];
    for (const visitor of ['ana', 'bob', 'cid', 'dan']) {
      tickets.push(await room.join(sale, visitor));
    }
    clock.set(sale.opensAt);

    expect(
      tickets.map((ticket) => room.check(sale, ticket.token).admitted),
    ).toEqual([true, true, false, false]);
    expect(room.check(sale, tickets[3]?.token ?? '')).toMatchObject({
      ahead: 1,
      waitMs: 2000,
    });
    clock.advance(2 * DurationMs.Second);
    expect(room.check(sale, tickets[3]?.token ?? '').admitted).toBe(true);
    expect(await room.occupancy(sale)).toEqual({ joined: 4, admitted: 4 });
  });

  it('gives a pass the sale verifies until it expires', async () => {
    const ticket = await room.join(sale, 'ana');
    clock.set(sale.opensAt);
    const pass = room.check(sale, ticket.token).pass ?? '';

    expect(room.verifyPass(sale, pass)).toBe('ana');
    clock.advance(sale.passTtlMs);
    expect(() => room.verifyPass(sale, pass)).toThrow(
      expect.objectContaining({ code: WaitingRoomErrorCode.PassExpired }),
    );
  });

  it('refuses a forged ticket, a ticket of another room and a ticket used as a pass', async () => {
    const ticket = await room.join(sale, 'ana');
    const forged = new WaitingRoom(
      new InMemoryQueueLine(),
      clock,
      'other-secret',
    );
    const other = await forged.join(sale, 'ana');

    expect(() => room.check(sale, other.token)).toThrow(
      expect.objectContaining({ code: WaitingRoomErrorCode.InvalidTicket }),
    );
    expect(() =>
      room.check({ ...sale, roomId: 'another' }, ticket.token),
    ).toThrow(
      expect.objectContaining({ code: WaitingRoomErrorCode.InvalidTicket }),
    );
    expect(() => room.verifyPass(sale, ticket.token)).toThrow(
      expect.objectContaining({ code: WaitingRoomErrorCode.InvalidPass }),
    );
  });
});
