import { Injectable } from '@nestjs/common';
import { AgreementSubject, type AcceptanceList } from '@contracts/agreements';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AgreementViews } from './agreement-views.ts';
import { SubjectAcceptances } from './subject-acceptances.ts';

/** The acceptances of a person and of their active tenant, newest first, each with its agreement. */
@Injectable()
export class ListAcceptancesUseCase {
  constructor(
    private readonly acceptances: SubjectAcceptances,
    private readonly catalog: AgreementCatalog,
  ) {}

  /**
   * Lists both subjects' acceptances.
   * @param context Person and active tenant.
   * @returns The acceptances, withdrawn ones included.
   */
  async execute(context: AgreementSubjectContext): Promise<AcceptanceList> {
    const [lists, agreements] = await Promise.all([
      Promise.all(
        [AgreementSubject.User, AgreementSubject.Tenant].map((subject) =>
          this.acceptances.storeOf(subject, context).list(),
        ),
      ),
      this.catalog.all(),
    ]);
    const byId = new Map(agreements.map((a) => [a.id, a]));
    return {
      items: lists
        .flat()
        .sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime())
        .flatMap((a) => {
          const agreement = byId.get(a.agreementId);
          return agreement === undefined
            ? []
            : [AgreementViews.acceptance(a, agreement)];
        }),
    };
  }
}
