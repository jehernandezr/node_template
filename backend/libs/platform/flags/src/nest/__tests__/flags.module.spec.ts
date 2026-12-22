import { Test } from '@nestjs/testing';
import { OpenFeature } from '@openfeature/server-sdk';
import { CacheModule } from '@platform/cache/nest';
import { ConfigModule } from '@platform/config/nest';
import { KernelModule } from '@platform/kernel/nest';
import { ResilienceModule } from '@platform/resilience/nest';
import { DatabaseFlagStore } from '../../database-flag-store.ts';
import { FlagRules } from '../../flag-rules.ts';
import { FlagStore } from '../../flag-store.ts';
import { InMemoryFlagRules } from '../../in-memory-flag-rules.ts';
import { FlagEvaluator } from '../../flag-evaluator.ts';
import { FlagsModule } from '../flags.module.ts';

/** Stands for the global persistence module that provides the rules of a service. */
class StoredRulesModule {}

describe('FlagsModule', () => {
  it('evaluates the flags declared in FEATURE_FLAGS', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          env: {
            FEATURE_FLAGS: JSON.stringify([
              { flag: 'new_reports', enabled: true, tenants: ['tenant-a'] },
            ]),
          },
        }),
        FlagsModule.forRoot(),
      ],
    }).compile();

    const evaluator = moduleRef.get(FlagEvaluator);

    await expect(
      evaluator.enabledFlags({ tenantId: 'tenant-a', userId: 'user-a' }),
    ).resolves.toEqual(['new_reports']);
    await moduleRef.close();
  });

  it('reads the operator rules over the configured ones with FLAGS_STORE=database', async () => {
    const rules = new InMemoryFlagRules([
      { flag: 'new_reports', enabled: false, rolloutPercent: 0 },
    ]);
    const moduleRef = await Test.createTestingModule({
      imports: [
        KernelModule,
        ConfigModule.forRoot({
          env: {
            FLAGS_STORE: 'database',
            FEATURE_FLAGS: JSON.stringify([
              { flag: 'new_reports', enabled: true, tenants: ['tenant-a'] },
            ]),
          },
        }),
        ResilienceModule.forRoot(),
        CacheModule.forRoot(),
        {
          module: StoredRulesModule,
          global: true,
          providers: [{ provide: FlagRules, useValue: rules }],
          exports: [FlagRules],
        },
        FlagsModule.forRoot({ rules: FlagRules }),
      ],
    }).compile();

    expect(moduleRef.get(FlagStore)).toBeInstanceOf(DatabaseFlagStore);
    await expect(
      moduleRef
        .get(FlagEvaluator)
        .enabledFlags({ tenantId: 'tenant-a', userId: 'user-a' }),
    ).resolves.toEqual([]);
    await moduleRef.close();
  });

  it('answers OpenFeature clients from the same rules once started', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          env: {
            FEATURE_FLAGS: JSON.stringify([
              { flag: 'new_reports', enabled: true, tenants: ['tenant-a'] },
            ]),
          },
        }),
        FlagsModule.forRoot(),
      ],
    }).compile();
    await moduleRef.init();

    await expect(
      OpenFeature.getClient().getBooleanValue('new_reports', false, {
        targetingKey: 'user-a',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(true);
    await moduleRef.close();
  });
});
