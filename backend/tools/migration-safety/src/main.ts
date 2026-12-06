import { DestructiveSqlDetector } from './destructive-sql-detector.ts';
import { MigrationSafetyCheck } from './migration-safety-check.ts';
import { MigrationSafetyCommand } from './migration-safety-command.ts';
import { MigrationSourceScanner } from './migration-source-scanner.ts';
import { NodeMigrationFiles } from './node-migration-files.ts';
import { ReviewedTightenings } from './reviewed-tightenings.ts';

const command = new MigrationSafetyCommand(
  new NodeMigrationFiles(),
  new MigrationSafetyCheck(
    new MigrationSourceScanner(),
    new DestructiveSqlDetector(),
    new ReviewedTightenings(),
  ),
  (line) => process.stdout.write(`${line}\n`),
);

process.exitCode = await command.run(process.argv.slice(2));
