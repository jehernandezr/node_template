import { SystemClock } from '@platform/kernel';
import { MigrationGenerator } from '../migration-generator.ts';
import { MigrationSourceRenderer } from '../migration-source-renderer.ts';
import { MigrationGenerateCommand } from './migration-generate-command.ts';

const command = new MigrationGenerateCommand(
  new MigrationGenerator(new SystemClock(), new MigrationSourceRenderer()),
  process.env,
  (text) => process.stdout.write(`${text}\n`),
);

process.exitCode = await command.run(process.argv.slice(2));
