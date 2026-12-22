import { Injectable } from '@nestjs/common';
import { AgreementSubject } from '@contracts/agreements';
import type { UserRef } from '@contracts/platform';
import { RepositoryKit, UserShardRepository } from '@platform/persistence';
import type { Acceptance } from '../domain/acceptance.ts';
import { UserAcceptanceStore } from '../ports/user-acceptance-store.ts';
import { AcceptanceRows } from './acceptance-rows.ts';
import { UserAcceptanceEntity } from './entities/user-acceptance.entity.ts';

/** `UserAcceptanceStore` over `user_acceptances` in the person's shard. */
@Injectable()
export class TypeOrmUserAcceptanceStore
  extends UserShardRepository
  implements UserAcceptanceStore
{
  private owner: string | null = null;

  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /** Also keeps the person's id: the shard holds the acceptances of the other people routed to it. */
  override forUser(user: UserRef): this {
    const view = super.forUser(user);
    view.owner = user.userId;
    return view;
  }

  async list(): Promise<readonly Acceptance[]> {
    const rows = await this.read((manager) =>
      manager.find(UserAcceptanceEntity, {
        where: { userId: this.owner ?? '' },
        order: { acceptedAt: 'DESC' },
      }),
    );
    return rows.map((row) =>
      AcceptanceRows.acceptanceOf(row, AgreementSubject.User),
    );
  }

  async add(acceptance: Acceptance): Promise<void> {
    await this.write((manager) =>
      manager.insert(UserAcceptanceEntity, AcceptanceRows.rowOf(acceptance)),
    );
  }

  async revoke(acceptanceId: string, at: Date): Promise<void> {
    await this.write((manager) =>
      manager.update(
        UserAcceptanceEntity,
        { id: acceptanceId, userId: this.owner ?? '' },
        { revokedAt: at },
      ),
    );
  }

  async attachEvidence(acceptanceId: string, fileId: string): Promise<void> {
    await this.write((manager) =>
      manager.update(
        UserAcceptanceEntity,
        { id: acceptanceId, userId: this.owner ?? '' },
        { evidenceFileId: fileId },
      ),
    );
  }
}
