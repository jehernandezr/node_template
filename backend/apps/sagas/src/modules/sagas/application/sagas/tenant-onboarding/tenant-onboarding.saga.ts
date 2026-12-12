import { OpenAccountCall } from '@contracts/billing';
import {
  ActivateTenantCall,
  CreateTenantCall,
  TenantKind,
} from '@contracts/identity';
import {
  NotificationType,
  NotifyUserCall,
  TemplateParameter,
} from '@contracts/notifications';
import {
  SagaType,
  TENANT_DIRECTORY_FOLLOWERS,
  type TenantOnboardingState,
} from '@contracts/sagas';
import { Saga } from '@platform/saga';

/**
 * Tenant creation: creates the tenant in provisioning, records it in each service's shard directory with the
 * placement identity chose, opens its billing account, activates it and welcomes its owner. Every step has its
 * reversal: if a step fails, the welcome is withdrawn from the inbox (an email already sent stays sent), the tenant goes
 * back to provisioning, the billing account is closed, the services remove the tenant's row, the tenant is discarded and
 * its slug is released.
 */
export class TenantOnboardingSaga extends Saga<TenantOnboardingState> {
  readonly type = SagaType.TenantOnboarding;

  protected override define(): void {
    this.step(CreateTenantCall, {
      input: (state) => ({
        tenantId: state.tenantId,
        slug: state.slug,
        name: state.name,
        region: state.region,
        kind: TenantKind.Organization,
        ownerUserId: state.owner.userId,
      }),
      compensationInput: (state) => ({ tenantId: state.tenantId }),
    });
    for (const follower of TENANT_DIRECTORY_FOLLOWERS) {
      this.step(follower.tenantDirectoryPlace, {
        input: (state) => state.directory,
        compensationInput: (state) => ({ tenantId: state.tenantId }),
      });
    }
    this.step(OpenAccountCall, {
      input: (state) => ({
        tenantId: state.tenantId,
        ownerUserId: state.owner.userId,
      }),
      compensationInput: (state) => ({ tenantId: state.tenantId }),
    });
    this.step(ActivateTenantCall, {
      input: (state) => ({ tenantId: state.tenantId }),
      compensationInput: (state) => ({ tenantId: state.tenantId }),
    });
    this.step(NotifyUserCall, {
      input: (state) => ({
        notificationId: state.welcomeId,
        user: state.owner,
        tenantId: state.tenantId,
        type: NotificationType.AccountActivity,
        parameters: [{ name: TemplateParameter.TenantName, value: state.name }],
      }),
      compensationInput: (state) => ({
        notificationId: state.welcomeId,
        user: state.owner,
      }),
    });
  }
}
