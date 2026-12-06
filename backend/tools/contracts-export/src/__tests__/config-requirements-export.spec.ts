import { z } from 'zod';
import { ConfigRequirementsExport } from '../config-requirements-export.ts';
import { ConfigRequirementsExportBuilder } from '../config-requirements-export-builder.ts';
import { ConfigRequirement } from '../export-constants.ts';
import { StaticConfigSource } from './utils/static-config-source.ts';

describe('ConfigRequirementsExport', () => {
  describe('build', () => {
    it('builds the requirements of the services the source finds', async () => {
      const artifact = new ConfigRequirementsExport(
        new StaticConfigSource({
          billing: z.object({ BILLING_TRIAL_DAYS: z.string() }),
        }),
        new ConfigRequirementsExportBuilder([]),
      );

      const built = await artifact.build(['billing', 'platform']);

      expect(built['services']).toEqual({
        billing: { BILLING_TRIAL_DAYS: ConfigRequirement.Required },
      });
    });
  });
});
