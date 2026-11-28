import { AppCalleesDiscovery } from '../app-callees-discovery.js';
import { ExportPaths } from '../export-paths.js';
import { FakeModuleLoader } from './utils/fake-module-loader.js';
import { InMemoryFileSystem } from './utils/in-memory-file-system.js';

const paths = new ExportPaths('/backend');
const billingCallees = paths.calleesOf('billing');
const identityCallees = paths.calleesOf('identity');

describe('AppCalleesDiscovery', () => {
  describe('load', () => {
    it('reads the list each application exports and skips a contract without an application', async () => {
      const discovery = new AppCalleesDiscovery(
        paths,
        new InMemoryFileSystem({ [billingCallees]: '', [identityCallees]: '' }),
        new FakeModuleLoader({
          [billingCallees]: { BILLING_CALLEES: ['identity'] },
          [identityCallees]: {
            IDENTITY_CALLEES: ['billing', 'tasks'],
            LIMIT: 3,
          },
        }),
      );

      const callees = await discovery.load(['billing', 'identity', 'platform']);

      expect([...callees.entries()]).toEqual([
        ['billing', ['identity']],
        ['identity', ['billing', 'tasks']],
      ]);
    });

    it('fails for an application without its callees file', async () => {
      const discovery = new AppCalleesDiscovery(
        paths,
        new InMemoryFileSystem({
          [`${paths.appsDir}/billing/src/main.ts`]: '',
        }),
        new FakeModuleLoader({}),
      );

      await expect(discovery.load(['billing'])).rejects.toThrow(
        /must declare the services it calls/,
      );
    });

    it.each([
      ['no list', { LIMIT: 3 }],
      ['two lists', { A: ['identity'], B: ['tasks'] }],
      ['a list of something else', { A: [1, 2] }],
    ])('fails for a callees file with %s', async (_label, exported) => {
      const discovery = new AppCalleesDiscovery(
        paths,
        new InMemoryFileSystem({ [billingCallees]: '' }),
        new FakeModuleLoader({ [billingCallees]: exported }),
      );

      await expect(discovery.load(['billing'])).rejects.toThrow(
        /must export exactly one list of service names/,
      );
    });
  });
});
