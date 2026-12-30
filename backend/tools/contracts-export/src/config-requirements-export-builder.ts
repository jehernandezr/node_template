import { z } from 'zod';
import type { ConfigSection } from '@platform/config';
import {
  CONFIG_REQUIREMENTS_FORMAT_VERSION,
  ConfigRequirement,
} from './export-constants.ts';
import { ExportError } from './export-error.ts';
import type { JsonObject } from './json.type.ts';

/**
 * Builds `config-requirements.json`: for each service, every variable of its configuration schema and of the
 * sections a deployed service validates, marked required when it has neither a default nor an optional value.
 * `config-coverage.ts` fails when the planned Terraform leaves a required one without a source.
 */
export class ConfigRequirementsExportBuilder {
  constructor(private readonly sections: readonly ConfigSection<unknown>[]) {}

  /**
   * The variables of each service, sorted by service and by name.
   * @param schemas Configuration schemas of each service with an application.
   * @returns The JSON value of the artifact.
   */
  build(schemas: ReadonlyMap<string, readonly z.ZodType[]>): JsonObject {
    const services = [...schemas.keys()].sort();
    return {
      formatVersion: CONFIG_REQUIREMENTS_FORMAT_VERSION,
      services: Object.fromEntries(
        services.map((service) => [
          service,
          this.variablesOf(service, [
            ...(schemas.get(service) ?? []),
            ...this.sections.map((section) => section.schema),
          ]),
        ]),
      ),
    };
  }

  private variablesOf(
    service: string,
    schemas: readonly z.ZodType[],
  ): JsonObject {
    const variables = new Map<string, ConfigRequirement>();
    for (const schema of schemas) {
      for (const [name, field] of Object.entries(
        this.shapeOf(service, schema),
      )) {
        const required = !field.safeParse(undefined).success;
        if (required || !variables.has(name)) {
          variables.set(
            name,
            required ? ConfigRequirement.Required : ConfigRequirement.Optional,
          );
        }
      }
    }
    return Object.fromEntries(
      [...variables.entries()].sort(([a], [b]) => a.localeCompare(b)),
    );
  }

  private shapeOf(
    service: string,
    schema: z.ZodType,
  ): Readonly<Record<string, z.ZodType>> {
    if (schema instanceof z.ZodObject) {
      return schema.shape as Record<string, z.ZodType>;
    }
    if (schema instanceof z.ZodPipe) {
      return this.shapeOf(service, schema.in as z.ZodType);
    }
    throw ExportError.forService(
      service,
      'its configuration schema must be an object of environment variables',
    );
  }
}
