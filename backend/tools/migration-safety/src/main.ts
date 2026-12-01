import { DestructiveSqlDetector } from './destructive-sql-detector.js';
import { MigrationSafetyCheck } from './migration-safety-check.js';
import { MigrationSafetyCommand } from './migration-safety-command.js';
import { MigrationSourceScanner } from './migration-source-scanner.js';
import { NodeMigrationFiles } from './node-migration-files.js';
import { ReviewedTightenings } from './reviewed-tightenings.js';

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
