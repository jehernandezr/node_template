import { join } from 'node:path';
import type { z } from 'zod';
import { ConfigRequirementsExportBuilder } from '../config-requirements-export-builder.ts';
import { DEPLOYED_CONFIG_SECTIONS } from '../deployed-config-sections.ts';
import { ConfigRequirement } from '../export-constants.ts';
import { PlatformConfigSections } from './utils/platform-config-sections.ts';

const PLATFORM_ROOT = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'libs',
  'platform',
);

describe('DEPLOYED_CONFIG_SECTIONS', () => {
  const discovered = new PlatformConfigSections(PLATFORM_ROOT).discover();
  const deployed = new Set(
    DEPLOYED_CONFIG_SECTIONS.map((section) => section.name),
  );

  it('is found among the sections the platform libraries export', () => {
    expect(
      DEPLOYED_CONFIG_SECTIONS.map((section) => section.name).filter(
        (name) => !discovered.some(({ section }) => section.name === name),
      ),
    ).toEqual([]);
  });

  it('lists every platform section with a required variable, so config-coverage checks its source', () => {
    const builder = new ConfigRequirementsExportBuilder([]);
    const missing = discovered
      .filter(({ section }) => !deployed.has(section.name))
      .filter(({ section }) =>
        Object.values(
          (
            builder.build(
              new Map<string, readonly z.ZodType[]>([
                [section.name, [section.schema]],
              ]),
            )['services'] as Record<string, Record<string, string>>
          )[section.name] ?? {},
        ).includes(ConfigRequirement.Required),
      )
      .map(({ file, section }) => `${section.name} (${file})`);

    expect(missing).toEqual([]);
  });
});
