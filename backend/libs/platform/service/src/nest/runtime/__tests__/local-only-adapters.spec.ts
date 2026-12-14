import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { ModuleRef } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { CachePort, InMemoryCache } from '@platform/cache';
import { ConfigValidationError, DeployEnvironment } from '@platform/config';
import { FlagStore, InMemoryFlagStore } from '@platform/flags';
import { JobLock } from '@platform/kernel';
import { InProcessJobLock } from '@platform/scheduling';
import { RoutingCache } from '@platform/sharding';
import { LocalOnlyAdapters } from '../local-only-adapters.ts';
import { SharedRoutingCache } from './utils/index.ts';

const checkOf = async (
  environment: DeployEnvironment,
): Promise<LocalOnlyAdapters> => {
  const moduleRef = await Test.createTestingModule({
    providers: [
      {
        provide: CachePort,
        useValue: new InMemoryCache({ clock: new FixedClock() }),
      },
      {
        provide: JobLock,
        useValue: new InProcessJobLock(
          new FixedClock(),
          new FixedRandomSource(),
        ),
      },
      { provide: RoutingCache, useValue: new SharedRoutingCache() },
      { provide: FlagStore, useValue: new InMemoryFlagStore() },
    ],
  }).compile();
  return new LocalOnlyAdapters(moduleRef.get(ModuleRef), environment);
};

describe('LocalOnlyAdapters', () => {
  it('lists each bound port whose adapter keeps its state in one process', async () => {
    const check = await checkOf(DeployEnvironment.Staging);

    expect(check.found()).toEqual([
      'CachePort: InMemoryCache',
      'JobLock: InProcessJobLock',
      'FlagStore: InMemoryFlagStore',
    ]);
  });

  it('refuses to start outside local with such a port', async () => {
    const check = await checkOf(DeployEnvironment.Staging);

    expect(() => check.onModuleInit()).toThrow(ConfigValidationError);
    expect(() => check.onModuleInit()).toThrow(
      /staging cannot run on adapters that keep their state in one process: CachePort: InMemoryCache, JobLock: InProcessJobLock, FlagStore: InMemoryFlagStore/,
    );
  });

  it('lets local start on in-process adapters', async () => {
    const check = await checkOf(DeployEnvironment.Local);

    expect(() => check.onModuleInit()).not.toThrow();
  });

  it('reads the environment of a process, local when it names none', () => {
    expect(
      LocalOnlyAdapters.environmentOf({ DEPLOY_ENVIRONMENT: 'prod' }),
    ).toBe('prod');
    expect(LocalOnlyAdapters.environmentOf({})).toBe(DeployEnvironment.Local);
  });

  it('refuses a built artifact that names no environment instead of running as local', () => {
    expect(() =>
      LocalOnlyAdapters.environmentOf({ NODE_ENV: 'production' }),
    ).toThrow(ConfigValidationError);
    expect(
      LocalOnlyAdapters.environmentOf({
        NODE_ENV: 'production',
        DEPLOY_ENVIRONMENT: 'local',
      }),
    ).toBe(DeployEnvironment.Local);
  });
});
