import { Module } from '@nestjs/common';
import { ConfigSection } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import { z } from 'zod';
import { AppConfigSchemaDiscovery } from '../app-config-schema-discovery.ts';
import { ExportPaths } from '../export-paths.ts';
import { FakeModuleLoader } from './utils/fake-module-loader.ts';
import { InMemoryFileSystem } from './utils/in-memory-file-system.ts';

const paths = new ExportPaths('/backend');
const billingDefinition = paths.serviceDefinitionOf('billing');
const billingSchema = z.object({ BILLING_TRIAL_DAYS: z.string() });
const TRIAL = new ConfigSection(
  'trial',
  z.object({ TRIAL_LENGTH: z.string().optional() }),
);

describe('AppConfigSchemaDiscovery', () => {
  describe('load', () => {
    it('reads the schema of the definition each application exports and skips a contract without an application', async () => {
      const discovery = new AppConfigSchemaDiscovery(
        paths,
        new InMemoryFileSystem({ [billingDefinition]: '' }),
        new FakeModuleLoader({
          [billingDefinition]: {
            billingService: { name: 'billing', configSchema: billingSchema },
            BILLING_LIMIT: 3,
            nothing: null,
          },
        }),
      );

      const schemas = await discovery.load(['billing', 'platform']);

      expect([...schemas.entries()]).toEqual([['billing', [billingSchema]]]);
    });

    it('adds the sections the root module of the definition validates', async () => {
      class BillingRoot {}
      Module({ imports: [ConfigModule.forFeature(TRIAL)] })(BillingRoot);
      const discovery = new AppConfigSchemaDiscovery(
        paths,
        new InMemoryFileSystem({ [billingDefinition]: '' }),
        new FakeModuleLoader({
          [billingDefinition]: {
            billingService: {
              name: 'billing',
              configSchema: billingSchema,
              rootModule: BillingRoot,
            },
          },
        }),
      );

      const schemas = await discovery.load(['billing']);

      expect(schemas.get('billing')).toEqual([billingSchema, TRIAL.schema]);
    });

    it('fails for an application without its definition file', async () => {
      const discovery = new AppConfigSchemaDiscovery(
        paths,
        new InMemoryFileSystem({
          [`${paths.appsDir}/billing/src/main.ts`]: '',
        }),
        new FakeModuleLoader({}),
      );

      await expect(discovery.load(['billing'])).rejects.toThrow(
        /must export its ServiceDefinition/,
      );
    });

    it.each([
      ['no definition', { LIMIT: 3 }],
      [
        'a definition of another service',
        { tasksService: { name: 'tasks', configSchema: billingSchema } },
      ],
      [
        'a definition without a schema',
        { billingService: { name: 'billing', configSchema: {} } },
      ],
      [
        'two definitions',
        {
          a: { name: 'billing', configSchema: billingSchema },
          b: { name: 'billing', configSchema: billingSchema },
        },
      ],
    ])('fails for a definition file with %s', async (_label, exported) => {
      const discovery = new AppConfigSchemaDiscovery(
        paths,
        new InMemoryFileSystem({ [billingDefinition]: '' }),
        new FakeModuleLoader({ [billingDefinition]: exported }),
      );

      await expect(discovery.load(['billing'])).rejects.toThrow(
        /must export exactly one ServiceDefinition named billing/,
      );
    });
  });
});
