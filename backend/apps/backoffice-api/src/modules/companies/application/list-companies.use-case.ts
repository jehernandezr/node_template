import { Injectable } from '@nestjs/common';
import type {
  CompanyPage,
  ListCompaniesRequest,
} from '@contracts/backoffice-api';
import type { UseCase } from '@platform/kernel';
import { CompanyPanels } from '../ports/company-panels.ts';

/** Pages the companies of the region, as identity lists its tenants on every shard. */
@Injectable()
export class ListCompaniesUseCase implements UseCase<
  ListCompaniesRequest,
  CompanyPage
> {
  constructor(private readonly panels: CompanyPanels) {}

  /**
   * Reads one page of companies.
   * @param input Lifecycle, text, cursor and page size.
   * @returns The page, partial when a shard did not answer.
   * @throws PeerUnavailableError if identity does not answer.
   */
  execute(input: ListCompaniesRequest): Promise<CompanyPage> {
    const { q, ...rest } = input;
    return this.panels.companies(
      q === undefined ? rest : { ...rest, search: q },
    );
  }
}
