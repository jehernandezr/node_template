import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';

/** Ports of the loopback interface that nothing listens on, for a container that must publish a port as itself. */
export class FreePorts {
  /**
   * Finds distinct free ports.
   * @param count How many.
   * @returns The ports, free when they were found.
   */
  static async take(count: number): Promise<number[]> {
    const servers = await Promise.all(
      Array.from(
        { length: count },
        () =>
          new Promise<ReturnType<typeof createServer>>((resolve) => {
            const server = createServer();
            server.listen(0, '127.0.0.1', () => resolve(server));
          }),
      ),
    );
    const ports = servers.map(
      (server) => (server.address() as AddressInfo).port,
    );
    await Promise.all(
      servers.map(
        (server) =>
          new Promise<void>((resolve) => server.close(() => resolve())),
      ),
    );
    return ports;
  }
}
