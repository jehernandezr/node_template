import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import type { AgreementType } from '@contracts/agreements';
import { AgreementsGuard } from './agreements.guard.ts';
import { REQUIRED_AGREEMENTS } from './requires-agreements-metadata.ts';

/** Writes the `@RequiresAgreements` metadata. */
export class RequiresAgreementsDecorator {
  /**
   * Builds the decorator that checks the person's acceptances before the handler runs.
   * @param types Agreement types the route needs.
   * @returns The method decorator.
   */
  static apply(...types: AgreementType[]): MethodDecorator {
    return applyDecorators(
      SetMetadata(REQUIRED_AGREEMENTS, types),
      UseGuards(AgreementsGuard),
    );
  }
}

/**
 * `@RequiresAgreements(AgreementType.DataProcessingConsent)`: a person who has not accepted a blocking agreement of
 * those types gets `AGREEMENTS.ACCEPTANCE.REQUIRED`.
 */
export const RequiresAgreements = RequiresAgreementsDecorator.apply;
