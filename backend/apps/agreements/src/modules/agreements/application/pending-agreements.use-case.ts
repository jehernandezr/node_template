import { Injectable } from '@nestjs/common';
import {
  AgreementSubject,
  type AgreementType,
  type PendingAgreements,
} from '@contracts/agreements';
import { Clock } from '@platform/kernel';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AgreementViews } from './agreement-views.ts';
import { SubjectAcceptances } from './subject-acceptances.ts';

/** The versions in force a person and their active tenant have not accepted. */
@Injectable()
export class PendingAgreementsUseCase {
  constructor(
    private readonly catalog: AgreementCatalog,
    private readonly acceptances: SubjectAcceptances,
    private readonly clock: Clock,
  ) {}

  /**
   * Lists what is pending, blocking first.
   * @param context Person and active tenant.
   * @param types Only these agreement types; every type when absent.
   * @returns The pending versions.
   */
  async execute(
    context: AgreementSubjectContext,
    types?: readonly AgreementType[],
  ): Promise<PendingAgreements> {
    const agreements = (await this.catalog.all()).filter(
      (a) => types === undefined || types.includes(a.definition.type),
    );
    const subjects = new Set(agreements.map((a) => a.definition.subject));
    const [ofUser, ofTenant] = await Promise.all(
      [AgreementSubject.User, AgreementSubject.Tenant].map((subject) =>
        subjects.has(subject)
          ? this.acceptances.storeOf(subject, context).list()
          : Promise.resolve([]),
      ),
    );
    const now = this.clock.now();
    const items = agreements.flatMap((agreement) => {
      const accepted = SubjectAcceptances.inForce(
        (agreement.definition.subject === AgreementSubject.User
          ? ofUser
          : ofTenant) ?? [],
        agreement.id,
      );
      const pending = agreement.pending(context, accepted, now);
      return pending === null
        ? []
        : [AgreementViews.pending(agreement, pending)];
    });
    return {
      items: items.sort((a, b) => Number(b.blocking) - Number(a.blocking)),
    };
  }
}
