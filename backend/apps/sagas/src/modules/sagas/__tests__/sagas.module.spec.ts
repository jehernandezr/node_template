import { SagaManager } from '../application/saga-manager.ts';
import { DeleteAccountSaga } from '../application/sagas/delete-account/delete-account.saga.ts';
import { MoveTenantSaga } from '../application/sagas/move-tenant/move-tenant.saga.ts';
import { TenantOnboardingSaga } from '../application/sagas/tenant-onboarding/tenant-onboarding.saga.ts';
import { SagasModule } from '../sagas.module.ts';

describe('SagasModule', () => {
  it('registers every saga and seals the manager at bootstrap', () => {
    const calls: string[] = [];
    const manager = {
      register: (...sagas: unknown[]) => {
        calls.push(`register ${sagas.length}`);
      },
      seal: () => {
        calls.push('seal');
      },
    } as unknown as SagaManager;

    new SagasModule(
      manager,
      new TenantOnboardingSaga(),
      new DeleteAccountSaga(),
      new MoveTenantSaga(),
    ).onApplicationBootstrap();

    expect(calls).toEqual(['register 3', 'seal']);
  });
});
