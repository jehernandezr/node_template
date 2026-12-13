import { Injectable } from '@nestjs/common';
import type { CompanyConsole } from '@contracts/backoffice-api';
import type { PlatformRole } from '@contracts/identity';
import type { UseCase } from '@platform/kernel';
import { ConsoleAccess } from '../domain/console-access.ts';
import { ConsolePanel } from '../domain/console-panel.enum.ts';
import { CompanyPanels } from '../ports/company-panels.ts';

/** Company to read and the platform roles of the operator reading it. */
export interface GetCompanyConsoleInput {
  readonly tenantId: string;
  readonly platformRoles: readonly PlatformRole[];
}

/**
 * Reads the company and the panels of the company console the operator's roles see, in parallel; the others are
 * `null`.
 */
@Injectable()
export class GetCompanyConsoleUseCase implements UseCase<
  GetCompanyConsoleInput,
  CompanyConsole
> {
  constructor(private readonly panels: CompanyPanels) {}

  /**
   * Reads the console of a company.
   * @param input Company and platform roles of the operator.
   * @returns The console with a `null` panel for each one the roles do not see.
   * @throws CompanyNotFoundError if identity does not have the company.
   */
  async execute(input: GetCompanyConsoleInput): Promise<CompanyConsole> {
    const visible = ConsoleAccess.panelsFor(input.platformRoles);
    const [company, placements, sagas, billing] = await Promise.all([
      this.panels.company(input.tenantId),
      visible.has(ConsolePanel.Placements)
        ? this.panels.placements(input.tenantId)
        : null,
      visible.has(ConsolePanel.Sagas)
        ? this.panels.sagas(input.tenantId)
        : null,
      visible.has(ConsolePanel.Billing)
        ? this.panels.billing(input.tenantId)
        : null,
    ]);
    return { tenantId: input.tenantId, company, placements, sagas, billing };
  }
}
