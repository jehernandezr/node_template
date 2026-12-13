import type { UserRef } from '@contracts/platform';
import type { EntityManager } from 'typeorm';
import { UserErasures } from '../../../user-erasures.ts';

/** `UserErasures` in memory, without shards: one mark per user. */
export class InMemoryUserErasures extends UserErasures {
  readonly marks = new Map<string, { user: UserRef; at: Date }>();

  override async mark(user: UserRef, at: Date): Promise<Date> {
    const existing = this.marks.get(user.userId);
    if (existing !== undefined) {
      return existing.at;
    }
    this.marks.set(user.userId, { user, at });
    return at;
  }

  override async unmark(userId: string): Promise<boolean> {
    return this.marks.delete(userId);
  }

  override async isErased(user: UserRef): Promise<boolean> {
    return this.marks.has(user.userId);
  }

  override async erasedAmong(
    _manager: EntityManager,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    return new Set(userIds.filter((id) => this.marks.has(id)));
  }

  override async dueBefore(cutoff: Date): Promise<readonly UserRef[]> {
    return [...this.marks.values()]
      .filter(({ at }) => at < cutoff)
      .map(({ user }) => user);
  }
}
