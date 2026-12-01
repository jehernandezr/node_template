import type { DynamicModule } from '@nestjs/common';
import {
  AppConfig,
  type ConfigEnv,
  type ConfigSection,
} from '@platform/config';
import { PlatformRuntimeModule } from '../../platform-runtime.module.js';
import type { ServiceDefinition } from '../../../../service-definition.js';

/** `AppConfig` that only records which sections a module asks for. */
class SectionRecorder extends AppConfig {
  readonly sections: ConfigSection<unknown>[] = [];

  override get<T>(section: ConfigSection<T>): T {
    this.sections.push(section as ConfigSection<unknown>);
    return undefined as T;
  }

  override root<T>(): T {
    return undefined as T;
  }
}

/** A provider `ConfigModule.forFeature` registers: the token of its section and the factory that reads it. */
interface SectionProvider {
  readonly provide: symbol;
  readonly useFactory: (config: AppConfig) => unknown;
}

/**
 * Which TLS variables of the data stores a service refuses to turn off for one of its environments, so a service
 * config test proves that a deployed service cannot reach PostgreSQL or Valkey in plain text. It parses what the
 * service validates when it starts: its own schema and every configuration section its platform runtime registers.
 * A service that stopped registering the database or Valkey section, or read the stores through a section of its own
 * that accepts plain text, would no longer refuse the variable.
 */
export class PlainDataStores {
  static readonly VARIABLES = ['DB_SSL', 'VALKEY_TLS'] as const;

  private static readonly SECTION_TOKEN = 'config.section.';

  /** The data store variables `service-base` adds to a service environment, so the runtime composes its adapters. */
  private static readonly SERVICE_BASE: ConfigEnv = {
    AWS_REGION: 'us-east-1',
    DB_AUTH: 'iam',
    DB_USER: 'service_app',
    DB_CATALOG_NAME: 'service_catalog',
    VALKEY_HOST: 'cache.serverless.example.test',
    VALKEY_PORT: '6379',
    VALKEY_CLUSTER: 'true',
    VALKEY_AUTH: 'iam-serverless',
    VALKEY_USER: 'service',
    VALKEY_CACHE_NAME: 'cache',
  };

  /**
   * Composes the platform runtime of the service with both TLS variables off and lists those its configuration
   * refuses.
   * @param definition Service definition, with its own schema.
   * @param env Environment of the service, with its `DEPLOY_ENVIRONMENT`.
   * @returns `DB_SSL` and `VALKEY_TLS` when they are refused, in that order; none in `local`.
   */
  static refused(definition: ServiceDefinition, env: ConfigEnv): string[] {
    const plain: ConfigEnv = {
      ...PlainDataStores.completed(env),
      DB_SSL: 'false',
      VALKEY_TLS: 'false',
    };
    const schemas = [
      definition.configSchema,
      ...PlainDataStores.sections(definition, env).map(
        (section) => section.schema,
      ),
    ];
    const paths = schemas
      .flatMap((schema) => schema.safeParse(plain).error?.issues ?? [])
      .map((issue) => issue.path.join('.'));
    return PlainDataStores.VARIABLES.filter((name) => paths.includes(name));
  }

  /**
   * The configuration sections the platform runtime of a service registers for an environment, completed with the
   * data store variables `service-base` adds.
   * @param definition Service definition.
   * @param env Environment of the service.
   * @returns The sections, each once.
   */
  static sections(
    definition: ServiceDefinition,
    env: ConfigEnv,
  ): ConfigSection<unknown>[] {
    const recorder = new SectionRecorder();
    for (const provider of PlainDataStores.providers(
      PlatformRuntimeModule.forService(definition, {
        env: PlainDataStores.completed(env),
      }),
    )) {
      provider.useFactory(recorder);
    }
    return [...new Set(recorder.sections)];
  }

  private static completed(env: ConfigEnv): ConfigEnv {
    return { ...PlainDataStores.SERVICE_BASE, ...env };
  }

  private static providers(module: DynamicModule): SectionProvider[] {
    const own = (module.providers ?? []).filter(
      (provider): provider is SectionProvider =>
        typeof provider === 'object' &&
        typeof provider.provide === 'symbol' &&
        (provider.provide.description ?? '').startsWith(
          PlainDataStores.SECTION_TOKEN,
        ) &&
        'useFactory' in provider,
    );
    const imported = (module.imports ?? []).flatMap((entry) =>
      PlainDataStores.isDynamic(entry) ? PlainDataStores.providers(entry) : [],
    );
    return [...own, ...imported];
  }

  private static isDynamic(entry: unknown): entry is DynamicModule {
    return typeof entry === 'object' && entry !== null && 'module' in entry;
  }
}
