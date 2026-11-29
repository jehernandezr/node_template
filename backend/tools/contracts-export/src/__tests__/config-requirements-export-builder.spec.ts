import { z } from 'zod';
import { ConfigSection } from '@platform/config';
import { ConfigRequirementsExportBuilder } from '../config-requirements-export-builder.js';
import {
  CONFIG_REQUIREMENTS_FORMAT_VERSION,
  ConfigRequirement,
} from '../export-constants.js';

const section = new ConfigSection(
  'shared',
  z.object({
    SHARED_REQUIRED: z.string(),
    SHARED_DEFAULT: z.string().default('x'),
    BILLING_GRACE_DAYS: z.string().optional(),
  }),
);

describe('ConfigRequirementsExportBuilder', () => {
  describe('build', () => {
    it('marks a variable required when it has neither a default nor an optional value, in the service or a section', () => {
      const builder = new ConfigRequirementsExportBuilder([section]);

      const built = builder.build(
        new Map<string, z.ZodType>([
          [
            'billing',
            z
              .object({
                BILLING_GRACE_DAYS: z.string(),
                BILLING_SERIES: z.string().default('FAC'),
                SHARED_DEFAULT: z.string().optional(),
              })
              .superRefine(() => undefined),
          ],
        ]),
      );

      expect(built).toEqual({
        formatVersion: CONFIG_REQUIREMENTS_FORMAT_VERSION,
        services: {
          billing: {
            BILLING_GRACE_DAYS: ConfigRequirement.Required,
            BILLING_SERIES: ConfigRequirement.Optional,
            SHARED_DEFAULT: ConfigRequirement.Optional,
            SHARED_REQUIRED: ConfigRequirement.Required,
          },
        },
      });
      expect(
        Object.keys(
          (built['services'] as Record<string, Record<string, string>>)[
            'billing'
          ] ?? {},
        ),
      ).toEqual([
        'BILLING_GRACE_DAYS',
        'BILLING_SERIES',
        'SHARED_DEFAULT',
        'SHARED_REQUIRED',
      ]);
    });

    it('reads the object a transformed schema starts from and sorts the services', () => {
      const builder = new ConfigRequirementsExportBuilder([]);

      const built = builder.build(
        new Map<string, z.ZodType>([
          ['tasks', z.object({ TASKS_LIMIT: z.string() }).transform((v) => v)],
          ['reports', z.object({ REPORTS_TTL: z.string().optional() })],
        ]),
      );

      expect(Object.keys(built['services'] as object)).toEqual([
        'reports',
        'tasks',
      ]);
      expect(built['services']).toEqual({
        reports: { REPORTS_TTL: ConfigRequirement.Optional },
        tasks: { TASKS_LIMIT: ConfigRequirement.Required },
      });
    });

    it('fails for a schema that is not an object of variables', () => {
      const builder = new ConfigRequirementsExportBuilder([]);

      expect(() =>
        builder.build(new Map<string, z.ZodType>([['tasks', z.string()]])),
      ).toThrow(/tasks.*must be an object of environment variables/);
    });
  });
});
