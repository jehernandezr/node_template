import { ActingUser } from '@platform/auth';
import { RateLimitTier } from '@platform/http';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import type { Actor } from '@platform/auth';
import {
  CreateTenantRoute,
  GetTenantRoute,
  UpdateTenantRoute,
  ListMyTenantsRoute,
  type CreateTenantRequest,
  type MyTenantPage,
  type TenantCreation,
  type TenantSummary,
  type UpdateTenantRequest,
} from '@contracts/identity';
import { IdentityResource } from '../../../../shared/enums/identity-resource.enum.js';
import { ListMyTenantsQuery } from '../../application/queries/list-my-tenants.query.js';
import { StartTenantOnboardingUseCase } from '../../application/use-cases/start-tenant-onboarding.use-case.js';
import { TenantReader } from '../../application/tenant-reader.js';
import { TenantSummaryView } from '../../application/tenant-summary-view.js';
import { UpdateTenantUseCase } from '../../application/use-cases/update-tenant.use-case.js';

/** HTTP edge of tenants: creation, the active tenant and the caller's tenants. */
@Resource(IdentityResource.Tenants)
export class TenantsController {
  constructor(
    private readonly reader: TenantReader,
    private readonly update: UpdateTenantUseCase,
    private readonly mine: ListMyTenantsQuery,
    private readonly onboarding: StartTenantOnboardingUseCase,
  ) {}

  /**
   * Starts the onboarding of a tenant owned by the caller.
   * @param input Slug and name.
   * @param actor Caller.
   * @returns The tenant and the saga that creates it.
   */
  @Endpoint(CreateTenantRoute, { rateLimit: RateLimitTier.Sensitive })
  createTenant(
    @Input() input: CreateTenantRequest,
    @CurrentActor() actor: Actor | undefined,
  ): Promise<TenantCreation> {
    return this.onboarding.execute(
      ActingUser.refOf(ActingUser.of(actor)),
      input,
    );
  }

  /**
   * Reads the active tenant.
   * @param actor Caller.
   * @returns The tenant.
   */
  @Endpoint(GetTenantRoute)
  async getTenant(
    @CurrentActor() actor: Actor | undefined,
  ): Promise<TenantSummary> {
    const user = ActingUser.of(actor);
    return TenantSummaryView.summary(await this.reader.get(user.tenantId));
  }

  /**
   * Updates the active tenant.
   * @param input Fields to change.
   * @param actor Caller.
   * @returns The tenant.
   */
  @Endpoint(UpdateTenantRoute)
  updateTenant(
    @Input() input: UpdateTenantRequest,
    @CurrentActor() actor: Actor | undefined,
  ): Promise<TenantSummary> {
    return this.update.execute(ActingUser.of(actor).tenantId, input);
  }

  /**
   * Lists the tenants of the caller.
   * @param actor Caller.
   * @returns The tenants.
   */
  @Endpoint(ListMyTenantsRoute)
  listMyTenants(
    @CurrentActor() actor: Actor | undefined,
  ): Promise<MyTenantPage> {
    return this.mine.execute(ActingUser.refOf(ActingUser.of(actor)));
  }
}
