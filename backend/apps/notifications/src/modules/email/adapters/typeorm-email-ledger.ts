import { Injectable } from '@nestjs/common';
import {
  CatalogDataSource,
  EntityQueries,
  OlderThan,
  PersistenceError,
  PersistenceErrorCode,
} from '@platform/persistence';
import type { EntityManager } from 'typeorm';
import {
  EmailLedger,
  EmailReservationKind,
  EmailStatus,
  type EmailRecord,
  type EmailReservation,
} from '../ports/email-ledger.ts';
import { EmailMessageEntity } from './entities/email-message.entity.ts';
import { EmailSuppressionEntity } from './entities/email-suppression.entity.ts';

/** `EmailLedger` over the catalog's `email_messages` and `email_suppressions`, always on the primary. */
@Injectable()
export class TypeOrmEmailLedger extends EmailLedger {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async find(messageId: string): Promise<EmailRecord | null> {
    const row = await this.run((manager) =>
      manager.findOneBy(EmailMessageEntity, { messageId }),
    );
    return row === null ? null : TypeOrmEmailLedger.toRecord(row);
  }

  /**
   * Reserves with an upsert that updates only a failed or abandoned row: Postgres takes the row with its lock, so of two
   * concurrent reservations only one returns the row. The abandonment window is measured with the database clock, the
   * same one that writes `updated_at`.
   * @param entry Email to reserve.
   * @param abandonedAfterMs Milliseconds after which a reservation in `Sending` is considered abandoned.
   * @returns `Reserved` if this send is the owner, or `Taken` with the current record.
   * @throws PersistenceError `PLATFORM.PERSISTENCE.CONTENTION` if the row disappears between the reservation and its read.
   */
  override async reserve(
    entry: Omit<EmailRecord, 'status' | 'providerId'>,
    abandonedAfterMs: number,
  ): Promise<EmailReservation> {
    const reserved = await this.run((manager) =>
      EntityQueries.upsert(
        manager,
        EmailMessageEntity,
        {
          messageId: entry.messageId,
          template: entry.template,
          templateVersion: entry.templateVersion,
          recipientHash: entry.recipientHash,
          status: EmailStatus.Sending,
          providerId: null,
          traceId: entry.traceId ?? null,
        },
        {
          conflict: ['messageId'],
          overwrite: [
            'template',
            'templateVersion',
            'recipientHash',
            'status',
            'traceId',
          ],
          clear: ['providerId'],
          when: [
            { status: EmailStatus.Failed },
            {
              status: EmailStatus.Sending,
              updatedAt: new OlderThan(abandonedAfterMs),
            },
          ],
          returning: ['messageId'],
        },
      ),
    );
    if (reserved.length > 0) {
      return { kind: EmailReservationKind.Reserved };
    }
    const current = await this.find(entry.messageId);
    if (current === null) {
      throw new PersistenceError(
        PersistenceErrorCode.Contention,
        'email reservation lost its row',
        { details: { messageId: entry.messageId } },
      );
    }
    return { kind: EmailReservationKind.Taken, current };
  }

  /** An upsert by message id, so two writes of the same message do not collide on the key. */
  override async record(entry: EmailRecord): Promise<void> {
    await this.run((manager) =>
      EntityQueries.upsert(
        manager,
        EmailMessageEntity,
        {
          messageId: entry.messageId,
          template: entry.template,
          templateVersion: entry.templateVersion,
          recipientHash: entry.recipientHash,
          status: entry.status,
          providerId: entry.providerId ?? null,
          traceId: entry.traceId ?? null,
        },
        {
          conflict: ['messageId'],
          overwrite: [
            'template',
            'templateVersion',
            'recipientHash',
            'status',
            'providerId',
            'traceId',
          ],
        },
      ),
    );
  }

  override async isSuppressed(recipientHash: string): Promise<boolean> {
    return this.run((manager) =>
      manager.existsBy(EmailSuppressionEntity, { recipientHash }),
    );
  }

  override async suppress(
    recipientHash: string,
    reason: string,
  ): Promise<void> {
    await this.run((manager) =>
      manager.upsert(EmailSuppressionEntity, { recipientHash, reason }, [
        'recipientHash',
      ]),
    );
  }

  private static toRecord(row: EmailMessageEntity): EmailRecord {
    return {
      messageId: row.messageId,
      template: row.template,
      templateVersion: row.templateVersion,
      recipientHash: row.recipientHash,
      status: row.status as EmailStatus,
      ...(row.providerId === null ? {} : { providerId: row.providerId }),
      ...(row.traceId === null ? {} : { traceId: row.traceId }),
    };
  }

  private async run<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    const dataSource = await this.catalog.get();
    const runner = dataSource.createQueryRunner('master');
    try {
      return await fn(runner.manager);
    } finally {
      await runner.release();
    }
  }
}
