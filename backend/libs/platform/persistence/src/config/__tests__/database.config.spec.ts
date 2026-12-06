import { DeployEnvironment } from '@platform/config';
import { DatabaseAuth } from '../../model/database-auth.enum.ts';
import { databaseConfigSchema } from '../database.config.ts';

const VALID_INSTANCES = JSON.stringify({
  'db-1': {
    primary: { host: 'primary.local', port: 5432 },
    replicas: [{ host: 'replica.local', port: 5433 }],
  },
});

describe('databaseConfigSchema', () => {
  describe('when the environment is valid', () => {
    it('parses the instances and applies the defaults', () => {
      const settings = databaseConfigSchema.parse({
        DB_USER: 'app',
        DB_PASSWORD: 'database-secret',
        DB_CATALOG_NAME: 'svc_catalog',
        DB_INSTANCES: VALID_INSTANCES,
      });

      expect(settings.DB_INSTANCES).toEqual({
        'db-1': {
          primary: { host: 'primary.local', port: 5432 },
          replicas: [{ host: 'replica.local', port: 5433 }],
        },
      });
      expect(settings.DB_CATALOG_NAME).toBe('svc_catalog');
      expect(settings.DB_SSL).toBe(false);
      expect(settings.DB_CONNECT_TIMEOUT_MS).toBe(5_000);
    });

    it('reads the connect timeout and rejects one below a millisecond', () => {
      const base = {
        DB_USER: 'app',
        DB_PASSWORD: 'database-secret',
        DB_CATALOG_NAME: 'svc_catalog',
      };

      expect(
        databaseConfigSchema.parse({ ...base, DB_CONNECT_TIMEOUT_MS: '250' })
          .DB_CONNECT_TIMEOUT_MS,
      ).toBe(250);
      expect(
        databaseConfigSchema.safeParse({ ...base, DB_CONNECT_TIMEOUT_MS: '0' })
          .success,
      ).toBe(false);
    });
  });

  describe('when the authentication is chosen', () => {
    it('defaults to the password', () => {
      expect(
        databaseConfigSchema.parse({
          DB_USER: 'app',
          DB_PASSWORD: 'database-secret',
          DB_CATALOG_NAME: 'svc_catalog',
        }).DB_AUTH,
      ).toBe(DatabaseAuth.Password);
    });

    it('requires DB_PASSWORD with password authentication', () => {
      const result = databaseConfigSchema.safeParse({
        DB_USER: 'app',
        DB_CATALOG_NAME: 'svc_catalog',
      });

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['DB_PASSWORD'],
      ]);
    });

    it('accepts IAM authentication without a password and with a reader user', () => {
      const settings = databaseConfigSchema.parse({
        DB_AUTH: 'iam',
        DB_USER: 'svc_app',
        DB_READER_USER: 'svc_reader',
        DB_CATALOG_NAME: 'svc_catalog',
      });

      expect(settings).toMatchObject({
        DB_AUTH: DatabaseAuth.Iam,
        DB_READER_USER: 'svc_reader',
      });
      expect(settings.DB_PASSWORD).toBeUndefined();
    });

    it('rejects an unknown authentication', () => {
      expect(
        databaseConfigSchema.safeParse({
          DB_AUTH: 'kerberos',
          DB_USER: 'app',
          DB_CATALOG_NAME: 'svc_catalog',
        }).success,
      ).toBe(false);
    });
  });

  describe('when the catalog name is missing', () => {
    it('fails instead of connecting to a database nobody creates', () => {
      const result = databaseConfigSchema.safeParse({
        DB_USER: 'app',
        DB_PASSWORD: 'database-secret',
        DB_INSTANCES: VALID_INSTANCES,
      });

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['DB_CATALOG_NAME'],
      ]);
    });
  });

  describe('when the instances JSON is invalid', () => {
    it('fails without echoing the password', () => {
      const result = databaseConfigSchema.safeParse({
        DB_USER: 'app',
        DB_PASSWORD: 'database-secret',
        DB_INSTANCES: '{"db-1": ',
      });

      expect(result.success).toBe(false);
      expect(JSON.stringify(result)).not.toContain('database-secret');
    });
  });

  describe('when the database is reached without TLS', () => {
    const base = {
      DB_USER: 'app',
      DB_PASSWORD: 'database-secret',
      DB_CATALOG_NAME: 'svc_catalog',
    };

    it.each([
      DeployEnvironment.Dev,
      DeployEnvironment.Staging,
      DeployEnvironment.Prod,
    ])('refuses DB_SSL=false in %s', (environment) => {
      const result = databaseConfigSchema.safeParse({
        ...base,
        DEPLOY_ENVIRONMENT: environment,
        DB_SSL: 'false',
      });

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['DB_SSL'],
      ]);
    });

    it('accepts it locally, where the database has no TLS', () => {
      expect(
        databaseConfigSchema.parse({
          ...base,
          DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
          DB_SSL: 'false',
        }).DB_SSL,
      ).toBe(false);
    });

    it('accepts TLS in a deployed environment', () => {
      expect(
        databaseConfigSchema.parse({
          ...base,
          DEPLOY_ENVIRONMENT: DeployEnvironment.Prod,
          DB_SSL: 'true',
        }).DB_SSL,
      ).toBe(true);
    });
  });

  describe('when the password is parsed', () => {
    it('reveals its value only through reveal()', () => {
      const settings = databaseConfigSchema.parse({
        DB_USER: 'app',
        DB_PASSWORD: 'database-secret',
        DB_CATALOG_NAME: 'svc_catalog',
      });

      expect(settings.DB_PASSWORD?.reveal()).toBe('database-secret');
      expect(String(settings.DB_PASSWORD)).not.toContain('database-secret');
    });
  });
});
