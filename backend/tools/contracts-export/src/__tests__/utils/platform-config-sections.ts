import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ConfigSection } from '@platform/config';

/** A configuration section a platform library exports, with the file that declares it. */
export interface DiscoveredConfigSection {
  readonly file: string;
  readonly section: ConfigSection<unknown>;
}

/** Finds every configuration section the platform libraries export, by loading each source file that declares one. */
export class PlatformConfigSections {
  private static readonly DECLARATION = /\bnew ConfigSection\b/;
  private static readonly SKIPPED_FOLDERS = new Set([
    '__tests__',
    'node_modules',
  ]);

  constructor(private readonly root: string) {}

  /**
   * Loads every source file under the root that declares a section and keeps the sections it exports.
   * @returns The sections, sorted by name.
   */
  discover(): DiscoveredConfigSection[] {
    return this.sourceFiles(this.root)
      .filter((file) =>
        PlatformConfigSections.DECLARATION.test(readFileSync(file, 'utf8')),
      )
      .flatMap((file) =>
        Object.values(jest.requireActual<Record<string, unknown>>(file))
          .filter(PlatformConfigSections.isSection)
          .map((section) => ({ file: relative(this.root, file), section })),
      )
      .sort((a, b) => a.section.name.localeCompare(b.section.name));
  }

  /**
   * Whether an exported value is a section. A file loaded by path gets its own copy of `@platform/config`, so the
   * check reads the shape instead of the class.
   * @param value Exported value.
   * @returns Whether it has the name, token and schema of a section.
   */
  static isSection(value: unknown): value is ConfigSection<unknown> {
    return (
      typeof value === 'object' &&
      value !== null &&
      typeof (value as ConfigSection<unknown>).name === 'string' &&
      typeof (value as ConfigSection<unknown>).token === 'symbol' &&
      typeof (value as ConfigSection<unknown>).schema?.safeParse === 'function'
    );
  }

  private sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        return PlatformConfigSections.SKIPPED_FOLDERS.has(entry.name)
          ? []
          : this.sourceFiles(path);
      }
      return entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')
        ? [path]
        : [];
    });
  }
}
