import type { UserRef } from '@contracts/platform';
import type { Acceptance } from '../../../domain/acceptance.ts';
import { UserAcceptanceStore } from '../../../ports/user-acceptance-store.ts';
import { InMemoryAcceptances } from './in-memory-acceptances.ts';

/** `UserAcceptanceStore` over shared rows; each `forUser` view sees one person's. */
export class InMemoryUserAcceptanceStore extends UserAcceptanceStore {
  constructor(
    readonly table = new InMemoryAcceptances(),
    private readonly user: UserRef | null = null,
  ) {
    super();
  }

  override forUser(user: UserRef): this {
    return new InMemoryUserAcceptanceStore(this.table, user) as this;
  }

  override async list(): Promise<readonly Acceptance[]> {
    return this.table.where((a) => a.userId === this.owner());
  }

  override async add(acceptance: Acceptance): Promise<void> {
    this.table.rows.push(acceptance);
  }

  override async revoke(acceptanceId: string, at: Date): Promise<void> {
    this.table.revoke(
      (a) => a.id === acceptanceId && a.userId === this.owner(),
      at,
    );
  }

  override async attachEvidence(
    acceptanceId: string,
    fileId: string,
  ): Promise<void> {
    this.table.attachEvidence(
      (a) => a.id === acceptanceId && a.userId === this.owner(),
      fileId,
    );
  }

  private owner(): string {
    if (this.user === null) {
      throw new Error('forUser was not called');
    }
    return this.user.userId;
  }
}
