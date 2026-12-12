import { z } from 'zod';
import { ArtifactWriter } from '../artifact-writer.ts';
import { AsyncApiBuilder } from '../async-api-builder.ts';
import { ConfigRequirementsExport } from '../config-requirements-export.ts';
import { ConfigRequirementsExportBuilder } from '../config-requirements-export-builder.ts';
import { ContractExporter } from '../contract-exporter.ts';
import { DatabaseConfigExportBuilder } from '../database-config-export-builder.ts';
import { OpenApiBuilder } from '../open-api-builder.ts';
import { ConfigRequirement, ExportScope } from '../export-constants.ts';
import { ExportPaths } from '../export-paths.ts';
import { GlobalUniquenessChecker } from '../global-uniqueness-checker.ts';
import { SchemaExportBuilder } from '../schema-export-builder.ts';
import { SchemaOwnership } from '../schema-ownership.ts';
import { TopologyBuilder } from '../topology-builder.ts';
import { WriteMode } from '../write-mode.ts';
import { ContractFixtures } from './utils/contract-fixtures.ts';
import { IndentedJsonRenderer } from './utils/indented-json-renderer.ts';
import { InMemoryFileSystem } from './utils/in-memory-file-system.ts';
import { StaticCalleesSource } from './utils/static-callees-source.ts';
import { StaticConfigSource } from './utils/static-config-source.ts';
import { StaticContractRegistry } from './utils/static-contract-registry.ts';

const paths = new ExportPaths('/backend');
const configRequirements = new ConfigRequirementsExport(
  new StaticConfigSource({
    billing: z.object({ BILLING_TRIAL_DAYS: z.string() }),
  }),
  new ConfigRequirementsExportBuilder([]),
);

describe('ContractExporter', () => {
  describe('run', () => {
    it('writes every contract, the topology and the asyncapi with the full scope', async () => {
      const fileSystem = new InMemoryFileSystem();
      const uniqueness = new GlobalUniquenessChecker();
      const topology = new TopologyBuilder(uniqueness);
      const exporter = new ContractExporter(
        new StaticContractRegistry(ContractFixtures.registered()),
        new SchemaExportBuilder(new SchemaOwnership(), uniqueness),
        topology,
        new AsyncApiBuilder(new SchemaOwnership(), topology),
        new OpenApiBuilder(),
        paths,
        new DatabaseConfigExportBuilder(),
        new StaticCalleesSource({ billing: ['identity'] }),
        configRequirements,
      );

      const report = await exporter.run(
        ExportScope.All,
        new ArtifactWriter(
          new IndentedJsonRenderer(),
          new WriteMode(fileSystem),
        ),
      );

      expect(
        fileSystem.contentOf(paths.contractExportOf('platform')),
      ).toBeDefined();
      expect(
        fileSystem.contentOf(paths.contractExportOf('identity')),
      ).toBeDefined();
      expect(fileSystem.contentOf(paths.topology)).toBeDefined();
      expect(fileSystem.contentOf(paths.asyncApi)).toBeDefined();
      expect(
        JSON.parse(fileSystem.contentOf(paths.databaseConfig) ?? '{}'),
      ).toEqual(new DatabaseConfigExportBuilder().build());
      expect(
        JSON.parse(fileSystem.contentOf(paths.configRequirements) ?? '{}')
          .services,
      ).toEqual({
        billing: { BILLING_TRIAL_DAYS: ConfigRequirement.Required },
      });
      expect(
        JSON.parse(fileSystem.contentOf(paths.topology) ?? '{}').callees,
      ).toEqual({ billing: ['identity'] });
      expect(report).toEqual({
        ok: true,
        lines: [
          `Wrote ${paths.contractExportOf('platform')}`,
          `Wrote ${paths.contractExportOf('identity')}`,
          `Wrote ${paths.contractExportOf('billing')}`,
          `Wrote ${paths.contractExportOf('sagas')}`,
          `Wrote ${paths.openApiOf('platform')}`,
          `Wrote ${paths.openApiOf('identity')}`,
          `Wrote ${paths.openApiOf('billing')}`,
          `Wrote ${paths.openApiOf('sagas')}`,
          `Wrote ${paths.topology}`,
          `Wrote ${paths.asyncApi}`,
          `Wrote ${paths.databaseConfig}`,
          `Wrote ${paths.configRequirements}`,
        ],
      });
    });

    it('writes only the topology with the topology-only scope', async () => {
      const fileSystem = new InMemoryFileSystem();
      const uniqueness = new GlobalUniquenessChecker();
      const topology = new TopologyBuilder(uniqueness);
      const exporter = new ContractExporter(
        new StaticContractRegistry(ContractFixtures.registered()),
        new SchemaExportBuilder(new SchemaOwnership(), uniqueness),
        topology,
        new AsyncApiBuilder(new SchemaOwnership(), topology),
        new OpenApiBuilder(),
        paths,
        new DatabaseConfigExportBuilder(),
        new StaticCalleesSource({ billing: ['identity'] }),
        configRequirements,
      );

      const report = await exporter.run(
        ExportScope.TopologyOnly,
        new ArtifactWriter(
          new IndentedJsonRenderer(),
          new WriteMode(fileSystem),
        ),
      );

      expect(fileSystem.contentOf(paths.topology)).toBeDefined();
      expect(fileSystem.contentOf(paths.asyncApi)).toBeUndefined();
      expect(report).toEqual({
        ok: true,
        lines: [`Wrote ${paths.topology}`],
      });
    });

    it('writes only the OpenAPI of each contract with the openapi-only scope', async () => {
      const fileSystem = new InMemoryFileSystem();
      const uniqueness = new GlobalUniquenessChecker();
      const topology = new TopologyBuilder(uniqueness);
      const exporter = new ContractExporter(
        new StaticContractRegistry(ContractFixtures.registered()),
        new SchemaExportBuilder(new SchemaOwnership(), uniqueness),
        topology,
        new AsyncApiBuilder(new SchemaOwnership(), topology),
        new OpenApiBuilder(),
        paths,
        new DatabaseConfigExportBuilder(),
        new StaticCalleesSource({ billing: ['identity'] }),
        configRequirements,
      );

      const report = await exporter.run(
        ExportScope.OpenApiOnly,
        new ArtifactWriter(
          new IndentedJsonRenderer(),
          new WriteMode(fileSystem),
        ),
      );

      expect(report.lines).toEqual([
        `Wrote ${paths.openApiOf('platform')}`,
        `Wrote ${paths.openApiOf('identity')}`,
        `Wrote ${paths.openApiOf('billing')}`,
        `Wrote ${paths.openApiOf('sagas')}`,
      ]);
      expect(
        fileSystem.contentOf(paths.contractExportOf('identity')),
      ).toBeUndefined();
      expect(
        JSON.parse(fileSystem.contentOf(paths.openApiOf('identity')) ?? '{}'),
      ).toMatchObject({ openapi: '3.1.0', info: { title: 'identity' } });
    });
  });
});
