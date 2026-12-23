import { QueueLine } from './queue-line.ts';

/** `QueueLine` of one process, for `local` and tests; it forgets nobody. */
export class InMemoryQueueLine extends QueueLine {
  private readonly rooms = new Map<string, Map<string, number>>();

  override async place(roomId: string, visitorId: string): Promise<number> {
    const room = this.rooms.get(roomId) ?? new Map<string, number>();
    this.rooms.set(roomId, room);
    const place = room.get(visitorId) ?? room.size + 1;
    room.set(visitorId, place);
    return place;
  }

  override async length(roomId: string): Promise<number> {
    return this.rooms.get(roomId)?.size ?? 0;
  }
}
