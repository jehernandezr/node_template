import { UnitClaims } from './unit-claims.ts';

/** `UnitClaims` in memory for one tenant, for local runs and tests. */
export class InMemoryUnitClaims extends UnitClaims {
  private readonly owners = new Map<string, string>();

  override async claim(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<readonly string[]> {
    const taken = [...(await this.taken(resource, units)).keys()];
    if (taken.length > 0) {
      return taken;
    }
    for (const unit of units) {
      this.owners.set(InMemoryUnitClaims.keyOf(resource, unit), ownerRef);
    }
    return [];
  }

  override async taken(
    resource: string,
    units: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    return new Map(
      units.flatMap((unit) => {
        const owner = this.owners.get(InMemoryUnitClaims.keyOf(resource, unit));
        return owner === undefined ? [] : [[unit, owner] as const];
      }),
    );
  }

  override async free(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<void> {
    for (const unit of units) {
      const key = InMemoryUnitClaims.keyOf(resource, unit);
      if (this.owners.get(key) === ownerRef) {
        this.owners.delete(key);
      }
    }
  }

  private static keyOf(resource: string, unit: string): string {
    return `${resource}\u0000${unit}`;
  }
}
