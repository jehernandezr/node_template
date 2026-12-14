import { HealthState } from '@platform/kernel';
import { CatalogHealthCheck } from '../catalog-health-check.ts';
import {
  ConnectionFailedError,
  HealthTestDatabases,
  ProbeErrorName,
} from './utils/index.ts';

describe('CatalogHealthCheck', () => {
  describe('when the catalog answers the probe', () => {
    it('reports up after running the probe query', async () => {
      const databases = new HealthTestDatabases();
      const check = new CatalogHealthCheck(databases.catalog);

      await expect(check.check()).resolves.toEqual({ state: HealthState.Up });
      expect(databases.factory.queries()).toEqual(['SELECT 1']);
    });
  });

  describe('when the probe query fails', () => {
    it('rejects with the same error so the registry reports the error name', async () => {
      const error = new ConnectionFailedError();
      const databases = new HealthTestDatabases();
      databases.factory.failQueriesOn(HealthTestDatabases.CATALOG, error);
      const check = new CatalogHealthCheck(databases.catalog);

      await expect(check.check()).rejects.toBe(error);
    });
  });

  describe('when the signal is already aborted', () => {
    it('rejects without opening the catalog', async () => {
      const databases = new HealthTestDatabases();
      const check = new CatalogHealthCheck(databases.catalog);

      await expect(check.check(AbortSignal.abort())).rejects.toMatchObject({
        name: ProbeErrorName.Abort,
      });
      expect(databases.opened()).toEqual([]);
    });
  });
});
