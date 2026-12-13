import type { Clock } from '@platform/kernel';
import {
  type ClaimOutboxRequest,
  OutboxStatus,
  type OutboxRecord,
} from '@platform/messaging';
import { In, type EntityManager, type SelectQueryBuilder } from 'typeorm';
import { OutboxEntity } from '../entities/outbox.entity.ts';
import { OutboxRecordMapper } from './outbox-record.mapper.ts';

interface OutboxCandidateRow {
  readonly id: string;
  readonly group_id: string | null;
  readonly created_at: Date | string;
  readonly seq: string | number;
}

interface OutboxCandidate {
  readonly id: string;
  readonly groupId: string | null;
  readonly createdAt: Date;
  readonly seq: number;
}

/**
 * Claims the due outbox records inside the transaction of the manager it receives: a single query with
 * `FOR UPDATE ... SKIP LOCKED` that respects per-group FIFO, and the lease with its fencing token.
 */
export class OutboxClaimQuery {
  private static readonly OPEN = [OutboxStatus.Pending, OutboxStatus.Failed];

  constructor(private readonly clock: Clock) {}

  /**
   * Returns up to `request.limit` records with the lease set, from the oldest `created_at` to the newest.
   * @param manager Manager of the shard.
   * @param request Limit, lease and worker.
   * @returns The claimed records.
   */
  async claim(
    manager: EntityManager,
    request: ClaimOutboxRequest,
  ): Promise<OutboxRecord[]> {
    if (request.limit <= 0) {
      return [];
    }
    const rows = await OutboxClaimQuery.due(
      manager,
      request,
    ).getRawMany<OutboxCandidateRow>();
    const picked = rows.map((row): OutboxCandidate => ({
      id: row.id,
      groupId: row.group_id,
      createdAt: new Date(row.created_at),
      seq: Number(row.seq),
    }));
    const candidates = await this.withoutSkippedPredecessors(manager, picked);
    if (candidates.length === 0) {
      return [];
    }
    const ids = candidates.map((candidate) => candidate.id);
    await manager
      .createQueryBuilder()
      .update(OutboxEntity)
      .set({
        leaseOwner: request.lease.owner,
        leaseToken: request.lease.token,
        leaseExpiresAt: new Date(request.now.getTime() + request.leaseMs),
        updatedAt: this.clock.now(),
      })
      .where('id IN (:...ids)', { ids })
      .execute();
    const leased = await manager.find(OutboxEntity, {
      where: { id: In(ids) },
    });
    const byId = new Map(leased.map((entity) => [entity.id, entity]));
    return ids.flatMap((id) => {
      const entity = byId.get(id);
      return entity === undefined ? [] : [OutboxRecordMapper.toRecord(entity)];
    });
  }

  /**
   * The open records whose lease is free and whose turn in their group has come, oldest first, locked and skipping
   * those another relay holds. A record waits while an earlier open record of its group is still pending a retry or
   * leased.
   */
  private static due(
    manager: EntityManager,
    request: ClaimOutboxRequest,
  ): SelectQueryBuilder<OutboxEntity> {
    return manager
      .createQueryBuilder(OutboxEntity, 'o')
      .select([
        'o.id AS id',
        'o.group_id AS group_id',
        'o.created_at AS created_at',
        'o.seq AS seq',
      ])
      .leftJoin(
        (blockers) =>
          blockers
            .select([
              'b.group_id AS group_id',
              'b.created_at AS created_at',
              'b.seq AS seq',
            ])
            .from(OutboxEntity, 'b')
            .distinctOn(['b.group_id'])
            .where('b.status IN (:...open)')
            .andWhere('b.groupId IS NOT NULL')
            .andWhere('(b.nextAttemptAt > :now OR b.leaseExpiresAt > :now)')
            .orderBy('b.group_id')
            .addOrderBy('b.created_at')
            .addOrderBy('b.seq'),
        'blocker',
        'blocker.group_id = o.group_id',
      )
      .where('o.status IN (:...open)', { open: OutboxClaimQuery.OPEN })
      .andWhere('o.nextAttemptAt <= :now', { now: request.now })
      .andWhere('(o.leaseExpiresAt IS NULL OR o.leaseExpiresAt <= :now)')
      .andWhere(
        '(blocker.group_id IS NULL OR o.createdAt < blocker.created_at OR (o.createdAt = blocker.created_at AND o.seq < blocker.seq))',
      )
      .orderBy('o.createdAt')
      .addOrderBy('o.seq')
      .limit(request.limit)
      .setLock('pessimistic_write', undefined, ['o'])
      .setOnLocked('skip_locked');
  }

  /**
   * Another relay may have locked (in its uncommitted claim) an earlier record of the group: `SKIP LOCKED`
   * skips it and its successor would look free. Discards the candidates of a group that has an earlier open record
   * outside the set this transaction just locked.
   * Only the ordering columns: the envelope of each open row of the group is not needed here.
   */
  private async withoutSkippedPredecessors(
    manager: EntityManager,
    candidates: readonly OutboxCandidate[],
  ): Promise<OutboxCandidate[]> {
    const groups = [
      ...new Set(
        candidates.flatMap((candidate) =>
          candidate.groupId === null ? [] : [candidate.groupId],
        ),
      ),
    ];
    if (groups.length === 0) {
      return [...candidates];
    }
    const others = await manager
      .createQueryBuilder(OutboxEntity, 'o')
      .select(['o.id', 'o.groupId', 'o.createdAt', 'o.seq'])
      .where('o.groupId IN (:...groups)', { groups })
      .andWhere('o.status IN (:...open)', {
        open: OutboxClaimQuery.OPEN,
      })
      .getMany();
    const mine = new Set(candidates.map((candidate) => candidate.id));
    const outside = others.filter((other) => !mine.has(other.id));
    return candidates.filter(
      (candidate) =>
        candidate.groupId === null ||
        !outside.some(
          (other) =>
            other.groupId === candidate.groupId &&
            OutboxClaimQuery.isEarlier(
              { createdAt: other.createdAt, seq: other.seq },
              candidate,
            ),
        ),
    );
  }

  /** Whether `a` goes before `b`: by `created_at` and, on a tie, by `seq`. */
  private static isEarlier(
    a: { readonly createdAt: Date; readonly seq: number },
    b: { readonly createdAt: Date; readonly seq: number },
  ): boolean {
    const ta = a.createdAt.getTime();
    const tb = b.createdAt.getTime();
    return ta < tb || (ta === tb && a.seq < b.seq);
  }
}
