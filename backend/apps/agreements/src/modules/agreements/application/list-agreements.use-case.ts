import { Injectable } from '@nestjs/common';
import type { AgreementList } from '@contracts/agreements';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AgreementViews } from './agreement-views.ts';

/** Every agreement with its versions, for the backoffice. */
@Injectable()
export class ListAgreementsUseCase {
  constructor(private readonly catalog: AgreementCatalog) {}

  /**
   * Reads the whole catalog for the backoffice, with every version of each agreement.
   * @returns The agreements, by key.
   */
  async execute(): Promise<AgreementList> {
    const agreements = await this.catalog.all();
    return { items: agreements.map((a) => AgreementViews.agreement(a)) };
  }
}
