import {
  Module,
  type DynamicModule,
  type ForwardReference,
  type Type,
} from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { AppConfig } from '../app-config.ts';
import { ConfigLoader } from '../config-loader.ts';
import type { ConfigEnv } from '../config-env.ts';
import { ConfigRegistry } from '../config-registry.ts';
import type { ConfigSection } from '../config-section.ts';
import { RegistryAppConfig } from '../registry-app-config.ts';
import { CONFIG_ENV } from './config.tokens.ts';
import type { z } from 'zod';

export interface ConfigModuleOptions {
  /** The service's own schema. Validated at startup and read with `AppConfig.root()`. */
  readonly schema?: z.ZodType;
  /** Environment to validate. Defaults to `process.env`. */
  readonly env?: ConfigEnv;
}

/**
 * Configuration. `forRoot` is global and provides `AppConfig`, `ConfigLoader` and
 * `ConfigRegistry`; `forFeature(section)` validates a section at startup. The
 * class has no `@Global()` so that each `forFeature` does not become global.
 */
@Module({})
export class ConfigModule {
  private static readonly EXPORTS = [AppConfig, ConfigLoader, ConfigRegistry];
  private static readonly SECTIONS = new WeakMap<
    DynamicModule,
    ConfigSection<unknown>
  >();

  /**
   * Loads and validates the configuration of the service.
   * @param options Root schema and environment.
   * @returns The global module.
   */
  static forRoot(options: ConfigModuleOptions = {}): DynamicModule {
    return {
      module: ConfigModule,
      global: true,
      providers: [
        { provide: CONFIG_ENV, useValue: options.env ?? process.env },
        {
          provide: ConfigLoader,
          useFactory: (env: ConfigEnv) => new ConfigLoader(env),
          inject: [CONFIG_ENV],
        },
        { provide: ConfigRegistry, useFactory: () => new ConfigRegistry() },
        {
          provide: AppConfig,
          useFactory: (loader: ConfigLoader, registry: ConfigRegistry) => {
            if (options.schema !== undefined) {
              registry.setRoot(loader.load(options.schema));
            }
            return new RegistryAppConfig(loader, registry);
          },
          inject: [ConfigLoader, ConfigRegistry],
        },
      ],
      exports: ConfigModule.EXPORTS,
    };
  }

  /**
   * Validates the section at startup and exposes it with its own token.
   * @param section Section to load.
   * @returns The module.
   */
  static forFeature<T>(section: ConfigSection<T>): DynamicModule {
    const feature: DynamicModule = {
      module: ConfigModule,
      providers: [
        {
          provide: section.token,
          useFactory: (config: AppConfig) => config.get(section),
          inject: [AppConfig],
        },
      ],
      exports: [section.token],
    };
    ConfigModule.SECTIONS.set(feature, section as ConfigSection<unknown>);
    return feature;
  }

  /**
   * The sections that `forFeature` validates anywhere in the imports of [root], read from the module metadata
   * without starting the application, so a tool can list the variables a service reads. Imports given as a promise
   * are not followed.
   * @param root Root module of a service, or any module.
   * @returns Each section once, in the order they are first imported.
   */
  static sectionsMountedBy(
    root: Type | DynamicModule,
  ): ConfigSection<unknown>[] {
    const sections = new Set<ConfigSection<unknown>>();
    const seen = new Set<unknown>();
    const visit = (entry: unknown): void => {
      const node = ConfigModule.resolved(entry);
      if (node === null || seen.has(node)) {
        return;
      }
      seen.add(node);
      const dynamic = typeof node === 'function' ? null : node;
      const section =
        dynamic === null ? undefined : ConfigModule.SECTIONS.get(dynamic);
      if (section !== undefined) {
        sections.add(section);
      }
      const moduleClass = dynamic === null ? (node as Type) : dynamic.module;
      const declared = (Reflect.getMetadata(
        MODULE_METADATA.IMPORTS,
        moduleClass,
      ) ?? []) as unknown[];
      for (const child of [...declared, ...(dynamic?.imports ?? [])]) {
        visit(child);
      }
    };
    visit(root);
    return [...sections];
  }

  private static resolved(entry: unknown): Type | DynamicModule | null {
    if (typeof entry === 'function') {
      return entry as Type;
    }
    if (
      typeof entry !== 'object' ||
      entry === null ||
      entry instanceof Promise
    ) {
      return null;
    }
    const reference = entry as Partial<ForwardReference>;
    if (typeof reference.forwardRef === 'function') {
      return ConfigModule.resolved(reference.forwardRef());
    }
    return 'module' in entry ? (entry as DynamicModule) : null;
  }
}
