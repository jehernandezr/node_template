import { AudienceKind, type Audience } from '@contracts/agreements';
import type { AgreementSubjectContext } from './agreement-subject-context.ts';

/** Whether a version applies to a person: any of its audiences is enough. */
export class AudienceRule {
  /**
   * Whether any audience takes in the person and their tenant.
   * @param audiences Audiences of the version.
   * @param subject Person and active tenant.
   * @returns Whether the version applies.
   */
  static applies(
    audiences: readonly Audience[],
    subject: AgreementSubjectContext,
  ): boolean {
    return audiences.some((audience) => AudienceRule.match(audience, subject));
  }

  private static match(
    audience: Audience,
    subject: AgreementSubjectContext,
  ): boolean {
    switch (audience.kind) {
      case AudienceKind.Everyone:
        return true;
      case AudienceKind.Tenant:
        return audience.value === subject.tenantId;
      case AudienceKind.Role:
        return subject.roles.includes(audience.value ?? '');
      case AudienceKind.Region:
        return audience.value === subject.region;
    }
  }
}
