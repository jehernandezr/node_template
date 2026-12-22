import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { RepositoryKit, UserShardRepository } from '@platform/persistence';
import { AcceptanceCode } from '../domain/acceptance-code.ts';
import { AcceptanceCodeStore } from '../ports/acceptance-code-store.ts';
import { AcceptanceCodeEntity } from './entities/acceptance-code.entity.ts';

/** `AcceptanceCodeStore` over `acceptance_codes` in the person's shard. */
@Injectable()
export class TypeOrmAcceptanceCodeStore
  extends UserShardRepository
  implements AcceptanceCodeStore
{
  private owner: string | null = null;

  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /** Also keeps the person's id: the shard holds the codes of the other people routed to it. */
  override forUser(user: UserRef): this {
    const view = super.forUser(user);
    view.owner = user.userId;
    return view;
  }

  async add(code: AcceptanceCode): Promise<void> {
    await this.write((manager) =>
      manager.insert(
        AcceptanceCodeEntity,
        TypeOrmAcceptanceCodeStore.rowOf(code),
      ),
    );
  }

  async find(codeId: string): Promise<AcceptanceCode | null> {
    const row = await this.read((manager) =>
      manager.findOneBy(AcceptanceCodeEntity, {
        id: codeId,
        userId: this.owner ?? '',
      }),
    );
    return row === null ? null : AcceptanceCode.restore(row);
  }

  async save(code: AcceptanceCode): Promise<void> {
    await this.write((manager) =>
      manager.update(
        AcceptanceCodeEntity,
        { id: code.id, userId: this.owner ?? '' },
        { attempts: code.attempts, usedAt: code.usedAt },
      ),
    );
  }

  private static rowOf(code: AcceptanceCode): AcceptanceCodeEntity {
    return {
      id: code.id,
      homeTenantId: code.homeTenantId,
      userId: code.userId,
      versionId: code.versionId,
      codeHash: code.codeHash,
      expiresAt: code.expiresAt,
      attempts: code.attempts,
      usedAt: code.usedAt,
    };
  }
}
