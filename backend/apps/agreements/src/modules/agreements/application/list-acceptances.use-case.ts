import { Injectable } from '@nestjs/common';
import { AgreementSubject, type AcceptanceList } from '@contracts/agreements';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';
import { AgreementViews } from './agreement-views.ts';
import { SubjectAcceptances } from './subject-acceptances.ts';

/** The acceptances of a person and of their active tenant, newest first. */
@Injectable()
export class ListAcceptancesUseCase {
  constructor(private readonly acceptances: SubjectAcceptances) {}

  /**
   * Lists both subjects' acceptances.
   * @param context Person and active tenant.
   * @returns The acceptances, withdrawn ones included.
   */
  async execute(context: AgreementSubjectContext): Promise<AcceptanceList> {
    const lists = await Promise.all(
      [AgreementSubject.User, AgreementSubject.Tenant].map((subject) =>
        this.acceptances.storeOf(subject, context).list(),
      ),
    );
    return {
      items: lists
        .flat()
        .sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime())
        .map((a) => AgreementViews.acceptance(a)),
    };
  }
}
