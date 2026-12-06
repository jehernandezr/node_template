import { OpenAccountCall } from '@contracts/billing';
import {
  ActivateTenantCall,
  CreateTenantCall,
  IdentitySaga,
  TenantKind,
} from '@contracts/identity';
import {
  NotificationType,
  NotifyUserCall,
  TemplateParameter,
} from '@contracts/notifications';
import type { TenantDirectoryEntry } from '@contracts/platform';
import { SagaDefinition, type SagaFlow } from '@platform/saga';
import type { UserRef } from '../../../../../shared/types/user-ref.type.ts';
import { TenantDirectoryFollowers } from './tenant-directory-followers.ts';

/** What the creation saga needs to create, bill, activate and welcome. */
export interface TenantOnboardingState {
  readonly tenantId: string;
  readonly slug: string;
  readonly name: string;
  readonly region: string;
  readonly owner: UserRef;
  /** Id of the welcome notification, fixed at start so a retry does not duplicate it. */
  readonly welcomeId: string;
  /** The placement identity chose, which the other services record in their directories. */
  readonly directory: TenantDirectoryEntry;
}

/**
 * Tenant creation: creates the tenant in provisioning, records it in each service's shard directory with the
 * placement identity chose, opens its billing account, activates it and welcomes its owner. Every step has its
 * reversal: if a step fails, the welcome is withdrawn from the inbox (an email already sent stays sent), the tenant goes
 * back to provisioning, the billing account is closed, the services remove the tenant's row, the tenant is discarded and
 * its slug is released.
 */
export class TenantOnboardingSaga extends SagaDefinition<TenantOnboardingState> {
  readonly type = IdentitySaga.TenantOnboarding;

  protected override define(flow: SagaFlow<TenantOnboardingState>): void {
    flow
      .step(CreateTenantCall)
      .input((state) => ({
        tenantId: state.tenantId,
        slug: state.slug,
        name: state.name,
        region: state.region,
        kind: TenantKind.Organization,
        ownerUserId: state.owner.userId,
      }))
      .compensationInput((state) => ({ tenantId: state.tenantId }));
    for (const follower of TenantDirectoryFollowers.ALL) {
      flow
        .step(follower.tenantDirectoryPlace)
        .input((state) => state.directory)
        .compensationInput((state) => ({ tenantId: state.tenantId }));
    }
    flow
      .step(OpenAccountCall)
      .input((state) => ({
        tenantId: state.tenantId,
        ownerUserId: state.owner.userId,
      }))
      .compensationInput((state) => ({ tenantId: state.tenantId }))
      .step(ActivateTenantCall)
      .input((state) => ({ tenantId: state.tenantId }))
      .compensationInput((state) => ({ tenantId: state.tenantId }))
      .step(NotifyUserCall)
      .input((state) => ({
        notificationId: state.welcomeId,
        user: state.owner,
        tenantId: state.tenantId,
        type: NotificationType.AccountActivity,
        parameters: [{ name: TemplateParameter.TenantName, value: state.name }],
      }))
      .compensationInput((state) => ({
        notificationId: state.welcomeId,
        user: state.owner,
      }));
  }
}
