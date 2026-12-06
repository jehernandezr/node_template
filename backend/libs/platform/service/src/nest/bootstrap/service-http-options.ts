import type { AbstractHttpAdapter } from '@nestjs/core';
import type { HttpApplicationConfigurer } from './http-application-configurer.ts';

/** How the HTTP process listens. */
export interface ServiceHttpOptions {
  /** 3000 by default. With 0 the operating system picks a free one. */
  readonly port?: number;
  /** `0.0.0.0` by default. */
  readonly host?: string;
  /** Nest HTTP adapter. Without a value, Nest loads `@nestjs/platform-express`. */
  readonly adapter?: AbstractHttpAdapter;
  readonly configurer?: HttpApplicationConfigurer;
  /**
   * Port of the Lattice target listener, on the same host. Only VPC Lattice reaches it, and only its requests carry a
   * caller identity the internal API trusts (ADR 0040). Without a value the process has no such listener.
   */
  readonly latticePort?: number;
}
