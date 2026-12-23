/** Port to the shared counter that gives each visitor of a room its place in line. */
export abstract class QueueLine {
  /**
   * Places a visitor at the end of the line, or returns the place they already have.
   * @param roomId The room.
   * @param visitorId The visitor.
   * @param ttlMs How long the line remembers the visitor: until the sale opens plus a day.
   * @returns Their place, from 1, in order of arrival.
   */
  abstract place(
    roomId: string,
    visitorId: string,
    ttlMs: number,
  ): Promise<number>;

  /**
   * How many visitors have joined the room.
   * @param roomId The room.
   * @returns The last place given, or 0.
   */
  abstract length(roomId: string): Promise<number>;
}
