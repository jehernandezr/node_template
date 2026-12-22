import { Injectable } from '@nestjs/common';
import type {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  Audience,
  AudienceKind,
} from '@contracts/agreements';
import { CatalogDataSource } from '@platform/persistence';
import { Agreement } from '../domain/agreement.ts';
import type { AgreementVersion } from '../domain/agreement-version.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AgreementEntity } from './entities/agreement.entity.ts';
import { AgreementVersionEntity } from './entities/agreement-version.entity.ts';

/** `AgreementCatalog` over `agreements` and `agreement_versions` in the catalog primary. */
@Injectable()
export class TypeOrmAgreementCatalog extends AgreementCatalog {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async all(): Promise<readonly Agreement[]> {
    return this.catalog.read(async (manager) => {
      const [agreements, versions] = await Promise.all([
        manager.find(AgreementEntity, { order: { key: 'ASC' } }),
        manager.find(AgreementVersionEntity),
      ]);
      return agreements.map((row) =>
        TypeOrmAgreementCatalog.agreementOf(
          row,
          versions.filter((v) => v.agreementId === row.id),
        ),
      );
    });
  }

  override byKey(key: string): Promise<Agreement | null> {
    return this.one({ key });
  }

  override byId(agreementId: string): Promise<Agreement | null> {
    return this.one({ id: agreementId });
  }

  override async byVersion(versionId: string): Promise<Agreement | null> {
    const version = await this.catalog.read((manager) =>
      manager.findOneBy(AgreementVersionEntity, { id: versionId }),
    );
    return version === null ? null : this.one({ id: version.agreementId });
  }

  /** The agreement row goes in with its first version, in the same transaction. */
  override async add(
    agreement: Agreement,
    version: AgreementVersion,
  ): Promise<void> {
    const { definition } = agreement;
    await this.catalog.write(async (manager) => {
      if (version.version === 1) {
        await manager.insert(AgreementEntity, {
          id: agreement.id,
          ...definition,
          createdAt: version.publishedAt,
        });
      } else {
        await manager.update(
          AgreementEntity,
          { id: agreement.id },
          { title: definition.title },
        );
      }
      await manager.insert(AgreementVersionEntity, {
        ...version,
        audiences: version.audiences.map((audience) => ({ ...audience })),
      });
    });
  }

  private async one(
    where: { key: string } | { id: string },
  ): Promise<Agreement | null> {
    return this.catalog.read(async (manager) => {
      const row = await manager.findOneBy(AgreementEntity, where);
      if (row === null) {
        return null;
      }
      const versions = await manager.findBy(AgreementVersionEntity, {
        agreementId: row.id,
      });
      return TypeOrmAgreementCatalog.agreementOf(row, versions);
    });
  }

  private static agreementOf(
    row: AgreementEntity,
    versions: readonly AgreementVersionEntity[],
  ): Agreement {
    return Agreement.restore(
      row.id,
      {
        key: row.key,
        type: row.type as AgreementType,
        subject: row.subject as AgreementSubject,
        requirement: row.requirement as AgreementRequirement,
        revocable: row.revocable,
        title: row.title,
        method: row.method as AcceptanceMethod,
      },
      versions.map((v) => ({
        id: v.id,
        agreementId: v.agreementId,
        version: v.version,
        fileId: v.fileId,
        sha256: v.sha256,
        language: v.language,
        effectiveAt: v.effectiveAt,
        change: v.change as AgreementChange,
        graceDays: v.graceDays,
        audiences: v.audiences.map((a): Audience => ({
          kind: a.kind as AudienceKind,
          ...(a.value === undefined ? {} : { value: a.value }),
        })),
        publishedAt: v.publishedAt,
      })),
    );
  }
}
