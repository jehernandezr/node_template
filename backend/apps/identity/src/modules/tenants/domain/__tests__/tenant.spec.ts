import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { PlanFeature, TenantKind, TenantLifecycle } from '@contracts/identity';
import { Tenant } from '../tenant.ts';

function aTenant(): Tenant {
  return Tenant.provision({
    id: 't-1',
    slug: 'acme',
    name: 'Acme',
    region: 'eu',
    kind: TenantKind.Organization,
  });
}

describe('Tenant', () => {
  it('moves from provisioning to active, suspended and back', () => {
    const tenant = aTenant();

    expect(tenant.canBeDiscarded()).toBe(true);
    expect(tenant.activate()).toBe(true);
    expect(tenant.activate()).toBe(false);
    expect(tenant.suspend()).toBe(true);
    expect(tenant.suspend()).toBe(false);
    expect(tenant.isActive()).toBe(false);
    expect(tenant.reactivate()).toBe(true);
    expect(tenant.snapshot().status).toBe(TenantLifecycle.Active);
    expect(tenant.canBeDiscarded()).toBe(false);
  });

  it('closes only a suspended organization, and returns it to suspended when the deletion is undone', () => {
    const tenant = aTenant();
    tenant.activate();
    const platform = Tenant.provision({
      id: 't-2',
      slug: 'platform',
      name: 'Platform',
      region: 'eu',
      kind: TenantKind.Platform,
    });
    platform.activate();
    platform.suspend();

    expect(tenant.isClosable()).toBe(false);
    expect(tenant.beginDeletion('Closed')).toBe(false);
    tenant.suspend();
    expect(tenant.isClosable()).toBe(true);
    expect(tenant.beginDeletion('Closed')).toBe(true);
    expect(tenant.beginDeletion('Closed')).toBe(false);
    expect(tenant.snapshot()).toMatchObject({
      status: TenantLifecycle.Deleting,
      statusReason: 'Closed',
    });
    expect(tenant.isClosable()).toBe(true);
    expect(tenant.cancelDeletion()).toBe(true);
    expect(tenant.snapshot().status).toBe(TenantLifecycle.Suspended);
    expect(platform.isClosable()).toBe(false);
  });

  it('keeps the reason of the last suspension or reactivation', () => {
    const tenant = aTenant();
    tenant.activate();

    tenant.suspend('Unpaid invoices');
    expect(tenant.snapshot().statusReason).toBe('Unpaid invoices');
    expect(tenant.suspend('Again')).toBe(false);
    expect(tenant.snapshot().statusReason).toBe('Unpaid invoices');

    tenant.reactivate();
    expect(tenant.snapshot().statusReason).toBeNull();
  });

  it('returns an active tenant to provisioning so it can be discarded', () => {
    const tenant = aTenant();
    tenant.activate();

    expect(tenant.deactivate()).toBe(true);
    expect(tenant.deactivate()).toBe(false);
    expect(tenant.snapshot().status).toBe(TenantLifecycle.Provisioning);
    expect(tenant.canBeDiscarded()).toBe(true);
  });

  it('does not deactivate a suspended tenant', () => {
    const tenant = aTenant();
    tenant.activate();
    tenant.suspend();

    expect(tenant.deactivate()).toBe(false);
    expect(tenant.snapshot().status).toBe(TenantLifecycle.Suspended);
  });

  describe('plan features', () => {
    const EARLIER = new FixedClock().now();
    const LATER = new Date(EARLIER.getTime() + DurationMs.Hour);

    it('keeps the later plan when an earlier change arrives after it', () => {
      const tenant = aTenant();

      expect(tenant.applyPlan([PlanFeature.AdvancedReports], LATER)).toBe(true);
      expect(tenant.applyPlan([PlanFeature.Billing], EARLIER)).toBe(false);
      expect(tenant.snapshot().planFeatures).toEqual([
        PlanFeature.AdvancedReports,
      ]);
    });

    it('applies the same change again so a retry finishes its effects', () => {
      const tenant = aTenant();
      tenant.applyPlan([PlanFeature.Billing], LATER);

      expect(tenant.applyPlan([PlanFeature.Billing], LATER)).toBe(true);
    });
  });
});
