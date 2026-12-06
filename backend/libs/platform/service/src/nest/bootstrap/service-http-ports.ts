import type { ConfigEnv } from '@platform/config';
import type { ServiceHttpOptions } from './service-http-options.ts';

/** The ports an HTTP process listens on, read from its environment: `PORT` and, where Lattice reaches it, `LATTICE_PORT`. */
export class ServiceHttpPorts {
  private static readonly DEFAULT_PORT = 3000;

  /**
   * Reads the public port (`PORT`, 3000 by default) and the Lattice target port (`LATTICE_PORT`, none by default).
   * @param env Process environment.
   * @returns The `port` and `latticePort` of the HTTP options.
   */
  static of(env: ConfigEnv): Pick<ServiceHttpOptions, 'port' | 'latticePort'> {
    const latticePort = env['LATTICE_PORT'];
    return {
      port: Number(env['PORT'] ?? ServiceHttpPorts.DEFAULT_PORT),
      ...(latticePort === undefined || latticePort === ''
        ? {}
        : { latticePort: Number(latticePort) }),
    };
  }
}
