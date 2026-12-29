import {
  GetOverviewRoute,
  type BackofficeOverview,
} from '@contracts/backoffice-api';
import { Endpoint, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { OverviewUseCase } from '../application/overview.use-case.ts';

/** HTTP route of the backoffice overview. */
@Resource(BackofficeApiResource.Overview)
export class OverviewController {
  constructor(private readonly overview: OverviewUseCase) {}

  /**
   * The counts the backoffice home shows, so an operator sees at a glance what needs attention.
   * @returns Tenants, sagas that need a person and dead-lettered messages.
   */
  @Endpoint(GetOverviewRoute)
  getOverview(): Promise<BackofficeOverview> {
    return this.overview.execute();
  }
}
