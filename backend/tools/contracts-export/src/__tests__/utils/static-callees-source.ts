import { ServiceCalleesSource } from '../../service-callees-source.ts';

/** Callees fixed by the test, to export without reading applications. */
export class StaticCalleesSource extends ServiceCalleesSource {
  constructor(
    private readonly callees: Readonly<Record<string, readonly string[]>> = {},
  ) {
    super();
  }

  override load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, readonly string[]>> {
    return Promise.resolve(
      new Map(
        Object.entries(this.callees).filter(([service]) =>
          services.includes(service),
        ),
      ),
    );
  }
}
