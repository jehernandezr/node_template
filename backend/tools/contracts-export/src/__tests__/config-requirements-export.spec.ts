import { z } from 'zod';
import { ConfigRequirementsExport } from '../config-requirements-export.js';
import { ConfigRequirementsExportBuilder } from '../config-requirements-export-builder.js';
import { ConfigRequirement } from '../export-constants.js';
import { StaticConfigSource } from './utils/static-config-source.js';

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
