import 'reflect-metadata';
import { type DynamicModule } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { defineRpc } from '@contracts/platform';
import { z } from 'zod';
import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { InMemoryProcessedRpcStore } from '../../__tests__/utils/index.ts';
import { ProcessedRpcRetentionJob } from '../../server/processed-rpc-retention-job.ts';
import { InternalApiModule } from '../internal-api.module.ts';
import { InternalTransportKind } from '../internal-transport-kind.enum.ts';
import { PublishedContracts } from '../published-contracts.ts';
import { DecoratedHandlers } from './utils/decorated-handlers.ts';
import { ExplorerRpcs } from './utils/explorer-rpcs.ts';
import { InternalApiPlatformTestingModule } from './utils/index.ts';
import { RecordingPurgeableStore } from '../../server/__tests__/utils/recording-purgeable-store.ts';

/** Global module that exposes the purgeable store to `InternalApiModule`, which does not see the root providers. */
const PurgeableStoreModule: DynamicModule = {
  module: class PurgeableStoreTestingModule {},
  global: true,
  providers: [RecordingPurgeableStore],
  exports: [RecordingPurgeableStore],
};

/** Call that modifies data without a compensation declared in the registry. */
const Uncompensated = defineRpc({
  id: 'stock.reserve.v1',
  input: z.object({ sku: z.string() }),
  output: z.object({ reservationId: z.string() }),
  idempotent: true,
  compensatedBy: 'stock.unknown.v1',
  errors: [],
  description: 'Reserves stock.',
});

describe('InternalApiModule', () => {
  describe('retention job', () => {
    it('get, purgeable store configured, returns the job and run purges before now minus retention', async () => {
      const ref = await Test.createTestingModule({
        imports: [
          InternalApiPlatformTestingModule,
          PurgeableStoreModule,
          InternalApiModule.forRoot({
            transport: InternalTransportKind.InProcess,
            processedStore: InMemoryProcessedRpcStore,
            purgeableStore: RecordingPurgeableStore,
            rpcs: [],
            retentionMs: 1000,
          }),
        ],
      }).compile();
      const store = ref.get(RecordingPurgeableStore);

      const before = Date.now();
      await ref.get(ProcessedRpcRetentionJob).run();
      const after = Date.now();

      expect(store.purgedBefore).toHaveLength(1);
      const cut = store.purgedBefore[0]?.getTime();
      expect(cut).toBeGreaterThanOrEqual(before - 1000);
      expect(cut).toBeLessThanOrEqual(after - 1000);
      await ref.close();
    });

    it('get, no purgeable store, the job is not registered', async () => {
      const ref = await Test.createTestingModule({
        imports: [
          InternalApiPlatformTestingModule,
          InternalApiModule.forRoot({
            transport: InternalTransportKind.InProcess,
            processedStore: InMemoryProcessedRpcStore,
            rpcs: [],
          }),
        ],
      }).compile();

      expect(() => ref.get(ProcessedRpcRetentionJob)).toThrow();
      await ref.close();
    });
  });

  describe('composition options', () => {
    it('forRoot, isGlobal false, the module is not global', () => {
      const module = InternalApiModule.forRoot({
        transport: InternalTransportKind.InProcess,
        processedStore: InMemoryProcessedRpcStore,
        rpcs: [],
        isGlobal: false,
      });

      expect(module.global).toBe(false);
    });

    it('forRoot, without isGlobal, the module is global', () => {
      const module = InternalApiModule.forRoot({
        transport: InternalTransportKind.InProcess,
        processedStore: InMemoryProcessedRpcStore,
        rpcs: [],
      });

      expect(module.global).toBe(true);
    });

    it('forRootAsync, factory options, publishes the RPCs it returns', async () => {
      const ref = await Test.createTestingModule({
        imports: [
          InternalApiPlatformTestingModule,
          InternalApiModule.forRootAsync({
            transport: InternalTransportKind.InProcess,
            processedStore: InMemoryProcessedRpcStore,
            useFactory: () => ({
              rpcs: [ExplorerRpcs.Count, ExplorerRpcs.Echo],
            }),
          }),
        ],
        providers: [DecoratedHandlers],
      }).compile();
      await ref.init();

      expect(
        ref.get(PublishedContracts).get(ExplorerRpcs.Count.id),
      ).not.toBeNull();
      await ref.close();
    });

    it('compile, call with an unregistered compensation, rejects with MissingCompensation', async () => {
      const ref = Test.createTestingModule({
        imports: [
          InternalApiPlatformTestingModule,
          InternalApiModule.forRoot({
            transport: InternalTransportKind.InProcess,
            processedStore: InMemoryProcessedRpcStore,
            rpcs: [Uncompensated],
          }),
        ],
      });

      await expect(ref.compile()).rejects.toMatchObject({
        code: InternalApiErrorCode.MissingCompensation,
      });
    });
  });
});
