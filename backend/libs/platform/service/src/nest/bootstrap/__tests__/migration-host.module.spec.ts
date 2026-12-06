import { RdsIamDatabaseTokenProvider } from '@platform/adapters-aws';
import { AwsModule } from '@platform/adapters-aws/nest';
import { TelemetryBootstrap } from '@platform/observability/setup';
import { DatabaseAuth, DatabaseTokenProvider } from '@platform/persistence';
import { PersistenceModule } from '@platform/persistence/nest';
import { PostgresPlatformModule } from '@platform/adapters-postgres/nest';
import { InvalidServiceDefinitionError } from '../../../errors/invalid-service-definition.error.ts';
import { ServiceDefinitionBuilder } from '../../../__tests__/utils/index.ts';
import { ImportedModules } from '../../runtime/__tests__/utils/index.ts';
import { ShardInstanceRegistry } from '@platform/sharding';
import { TypeOrmDirectoryStore } from '@platform/adapters-postgres';
import { ShardRegistrar } from '../../../shards/shard-registrar.ts';
import { MigrationHostModule } from '../migration-host.module.ts';

describe('MigrationHostModule', () => {
  const definition = ServiceDefinitionBuilder.aDefinition().build();
  const telemetry = TelemetryBootstrap.startWith({
    serviceName: definition.name,
    disabled: true,
  });

  it('migrates with only PostgreSQL when the pool uses a password', () => {
    const dynamic = MigrationHostModule.forService(definition, {}, telemetry);

    expect(ImportedModules.of(dynamic)).not.toContain(AwsModule);
  });

  it('lists the shards from the catalog primary, which only the owner role reaches', () => {
    const dynamic = MigrationHostModule.forService(definition, {}, telemetry);

    expect(
      ImportedModules.find(dynamic, PostgresPlatformModule)?.providers,
    ).toContainEqual(
      expect.objectContaining({ useValue: { directoryReadPrimary: true } }),
    );
  });

  it('registers the shards through the insert-only registry of the catalog directory', () => {
    const dynamic = MigrationHostModule.forService(definition, {}, telemetry);

    expect(dynamic.providers).toContainEqual({
      provide: ShardInstanceRegistry,
      useExisting: TypeOrmDirectoryStore,
    });
    expect(dynamic.providers).toContainEqual(
      expect.objectContaining({
        provide: ShardRegistrar,
        inject: expect.arrayContaining([ShardInstanceRegistry]),
      }),
    );
  });

  it('signs the owner tokens with the RDS signer of AWS when DB_AUTH=iam', () => {
    const dynamic = MigrationHostModule.forService(
      definition,
      { DB_AUTH: DatabaseAuth.Iam, AWS_REGION: 'us-east-1' },
      telemetry,
    );

    expect(ImportedModules.find(dynamic, AwsModule)?.providers).toContainEqual(
      expect.objectContaining({ provide: RdsIamDatabaseTokenProvider }),
    );
    expect(
      ImportedModules.find(dynamic, PersistenceModule)?.providers,
    ).toContainEqual({
      provide: DatabaseTokenProvider,
      useExisting: RdsIamDatabaseTokenProvider,
    });
  });

  it('refuses DB_AUTH=iam without AWS_REGION', () => {
    expect(() =>
      MigrationHostModule.forService(
        definition,
        { DB_AUTH: DatabaseAuth.Iam },
        telemetry,
      ),
    ).toThrow(InvalidServiceDefinitionError);
  });
});
