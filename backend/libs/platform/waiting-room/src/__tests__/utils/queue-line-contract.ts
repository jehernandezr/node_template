import type { QueueLine } from '../../queue-line.ts';

/**
 * Behaviour every `QueueLine` adapter shares.
 * @param name Name of the adapter.
 * @param create Creates an empty line.
 */
export function runQueueLineContract(
  name: string,
  create: () => QueueLine | Promise<QueueLine>,
): void {
  describe(`QueueLine contract: ${name}`, () => {
    const ttlMs = 60_000;
    let line: QueueLine;

    beforeEach(async () => {
      line = await create();
    });

    it('gives places in order of arrival and the same place to a visitor who joins again', async () => {
      expect(await line.place('sale-1', 'ana', ttlMs)).toBe(1);
      expect(await line.place('sale-1', 'bob', ttlMs)).toBe(2);
      expect(await line.place('sale-1', 'ana', ttlMs)).toBe(1);
      expect(await line.length('sale-1')).toBe(2);
    });

    it('keeps each room its own line', async () => {
      await line.place('sale-1', 'ana', ttlMs);

      expect(await line.place('sale-2', 'ana', ttlMs)).toBe(1);
      expect(await line.length('sale-3')).toBe(0);
    });

    it('gives distinct places to visitors joining at the same time', async () => {
      const visitors = Array.from(
        { length: 20 },
        (_, index) => `visitor-${index}`,
      );

      const places = await Promise.all(
        visitors.map((visitor) => line.place('rush', visitor, ttlMs)),
      );

      expect([...places].sort((a, b) => a - b)).toEqual(
        visitors.map((_, index) => index + 1),
      );
    });
  });
}
