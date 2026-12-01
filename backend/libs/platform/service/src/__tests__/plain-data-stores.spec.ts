import { ValkeyConfig } from '@platform/adapters-valkey';
import { DeployEnvironment } from '@platform/config';
import { DatabaseConfig } from '@platform/persistence';
import { PlainDataStores, ServiceDefinitionBuilder } from './utils/index.js';

describe('PlainDataStores', () => {
  const definition = ServiceDefinitionBuilder.aDefinition().build();
  const deployed = {
    DEPLOY_ENVIRONMENT: DeployEnvironment.Dev,
    SERVICE_NAME: definition.name,
  };

  it('parses the database and Valkey sections the platform runtime registers', () => {
    expect(PlainDataStores.sections(definition, deployed)).toEqual(
      expect.arrayContaining([DatabaseConfig, ValkeyConfig]),
    );
  });

  it('finds both TLS variables refused by a deployed runtime', () => {
    expect(PlainDataStores.refused(definition, deployed)).toEqual([
      'DB_SSL',
      'VALKEY_TLS',
    ]);
  });

  it('finds none refused by a local runtime', () => {
    expect(
      PlainDataStores.refused(definition, {
        ...deployed,
        DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
      }),
    ).toEqual([]);
  });
});
