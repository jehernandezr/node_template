import { Injectable } from '@nestjs/common';
import {
  AgreementsErrorCode,
  type AgreementVersionView,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import { Clock, IdGenerator } from '@platform/kernel';
import { Agreement } from '../domain/agreement.ts';
import { AgreementsError } from '../domain/agreements.error.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AgreementViews } from './agreement-views.ts';

/**
 * Appends a version to an agreement, creating it on its first version. A call that repeats the latest version (same
 * document, hash and effective date) returns it instead of appending another.
 */
@Injectable()
export class PublishAgreementVersionUseCase {
  constructor(
    private readonly catalog: AgreementCatalog,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Appends the version from the backoffice, or returns the latest one when the call repeats it.
   * @param input Agreement and version.
   * @returns The published version.
   * @throws AgreementsError `AGREEMENT.CONFLICT` if the key names an agreement with another type, subject,
   *   requirement or revocability; `VERSION.OUT_OF_ORDER` if it takes effect before the latest version.
   */
  async execute(
    input: PublishAgreementVersionInput,
  ): Promise<AgreementVersionView> {
    const found = await this.catalog.byKey(input.agreement.key);
    if (found !== null && !found.sameAs(input.agreement)) {
      throw new AgreementsError(AgreementsErrorCode.AgreementConflict);
    }
    const latest = found?.versions.at(-1);
    if (
      latest !== undefined &&
      latest.fileId === input.version.fileId &&
      latest.sha256 === input.version.sha256 &&
      latest.effectiveAt.getTime() ===
        new Date(input.version.effectiveAt).getTime()
    ) {
      return AgreementViews.version(latest);
    }
    const agreement =
      found ?? Agreement.create(this.ids.next().toString(), input.agreement);
    const version = agreement.publish(
      this.ids.next().toString(),
      input.version,
      this.clock.now(),
    );
    await this.catalog.add(agreement, version);
    return AgreementViews.version(version);
  }
}
