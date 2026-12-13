import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CatalogDataSource } from '@platform/persistence';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { PasskeyDirectory } from '../ports/passkey-directory.ts';
import { PasskeyLookupEntity } from './entities/passkey-lookup.entity.ts';

/** `PasskeyDirectory` over `passkey_lookup` in the catalog, under the SHA-256 of the credential id. */
@Injectable()
export class TypeOrmPasskeyDirectory extends PasskeyDirectory {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async register(
    credentialId: string,
    user: UserRef,
    region: string,
  ): Promise<void> {
    await this.catalog.write((manager) =>
      manager.insert(PasskeyLookupEntity, {
        credentialIdHash: this.hashOf(credentialId),
        userId: user.userId,
        homeTenantId: user.homeTenantId,
        region,
      }),
    );
  }

  override async ownerOf(credentialId: string): Promise<UserRef | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(PasskeyLookupEntity, {
        credentialIdHash: this.hashOf(credentialId),
      }),
    );
    return row === null
      ? null
      : { userId: row.userId, homeTenantId: row.homeTenantId };
  }

  override async relocateHomeTenant(
    homeTenantId: string,
    region: string,
  ): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(PasskeyLookupEntity, { homeTenantId }, { region }),
    );
  }

  override async remove(credentialId: string): Promise<void> {
    await this.catalog.write((manager) =>
      manager.delete(PasskeyLookupEntity, {
        credentialIdHash: this.hashOf(credentialId),
      }),
    );
  }

  private hashOf(credentialId: string): Buffer {
    return createHash('sha256').update(credentialId).digest();
  }
}
