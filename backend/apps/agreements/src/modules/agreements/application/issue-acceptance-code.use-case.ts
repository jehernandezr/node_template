import { Injectable } from '@nestjs/common';
import {
  AcceptanceMethod,
  AgreementsErrorCode,
  type AcceptanceCodeView,
} from '@contracts/agreements';
import { Clock } from '@platform/kernel';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';
import { AgreementsError } from '../domain/agreements.error.ts';
import { AudienceRule } from '../domain/audience-rule.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AcceptanceCodes } from './acceptance-codes.ts';

/** Emails a person a code to accept the version in force of an agreement accepted with a code. */
@Injectable()
export class IssueAcceptanceCodeUseCase {
  constructor(
    private readonly catalog: AgreementCatalog,
    private readonly codes: AcceptanceCodes,
    private readonly clock: Clock,
  ) {}

  /**
   * Sends a new code; earlier ones keep working until they expire.
   * @param context Person and active tenant.
   * @param versionId Version to accept.
   * @returns The id of the code and when it expires.
   * @throws AgreementsError `VERSION.NOT_FOUND`; `VERSION.NOT_CURRENT`; `ACCEPTANCE.NOT_IN_AUDIENCE`;
   *   `CODE.NOT_NEEDED` if the agreement is accepted without a code.
   */
  async execute(
    context: AgreementSubjectContext,
    versionId: string,
  ): Promise<AcceptanceCodeView> {
    const agreement = await this.catalog.byVersion(versionId);
    if (agreement === null) {
      throw new AgreementsError(AgreementsErrorCode.VersionNotFound);
    }
    const current = agreement.current(this.clock.now());
    if (current?.id !== versionId) {
      throw new AgreementsError(AgreementsErrorCode.VersionNotCurrent);
    }
    if (!AudienceRule.applies(current.audiences, context)) {
      throw new AgreementsError(AgreementsErrorCode.NotInAudience);
    }
    if (agreement.definition.method !== AcceptanceMethod.Code) {
      throw new AgreementsError(AgreementsErrorCode.CodeNotNeeded);
    }
    const code = await this.codes.issue(
      { userId: context.userId, homeTenantId: context.homeTenantId },
      versionId,
    );
    return { codeId: code.id, expiresAt: code.expiresAt.toISOString() };
  }
}
