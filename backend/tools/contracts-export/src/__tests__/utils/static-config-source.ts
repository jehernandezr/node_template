import type { z } from 'zod';
import { ServiceConfigSource } from '../../service-config-source.ts';

/** Configuration schemas fixed by the test, to export without reading applications. */
export class StaticConfigSource extends ServiceConfigSource {
  constructor(
    private readonly schemas: Readonly<Record<string, z.ZodType>> = {},
  ) {
    super();
  }

  override load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, readonly z.ZodType[]>> {
    return Promise.resolve(
      new Map(
        Object.entries(this.schemas)
          .filter(([service]) => services.includes(service))
          .map(([service, schema]) => [service, [schema]]),
      ),
    );
  }
}
