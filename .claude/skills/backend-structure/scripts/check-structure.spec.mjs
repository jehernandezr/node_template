/**
 * Tests for check-structure.mjs: each rule has a passing case and a failing case.
 * Run with `node --test .claude/skills/backend-structure/scripts/*.spec.mjs`.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  'check-structure.mjs',
);

class TempRepository {
  constructor() {
    this.root = mkdtempSync(join(tmpdir(), 'check-structure-'));
    execFileSync('git', ['init', '--quiet'], { cwd: this.root });
  }

  write(file, content = 'export class Sample {}\n') {
    const full = join(this.root, file);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
    return this;
  }

  check(mode = '--all') {
    const result = spawnSync('node', [SCRIPT, mode, this.root], {
      encoding: 'utf8',
    });
    return { status: result.status, output: result.stderr };
  }

  git(...args) {
    execFileSync('git', args, { cwd: this.root });
    return this;
  }

  dispose() {
    rmSync(this.root, { recursive: true, force: true });
  }
}

const LOOSE_FUNCTION = 'export function helper(): number {\n  return 1;\n}\n';

describe('check-structure.mjs', () => {
  let repo;
  beforeEach(() => {
    repo = new TempRepository();
  });
  afterEach(() => repo.dispose());

  describe('--staged', () => {
    it('checks the staged files and leaves the unstaged ones to the next commit', () => {
      repo
        .write('backend/libs/platform/cache/src/staged.ts', LOOSE_FUNCTION)
        .write('backend/libs/platform/cache/src/unstaged.ts', LOOSE_FUNCTION)
        .git('add', 'backend/libs/platform/cache/src/staged.ts');

      const { status, output } = repo.check('--staged');

      assert.equal(status, 1);
      assert.match(output, /staged\.ts/);
      assert.doesNotMatch(output, /unstaged\.ts/);
    });

    it('checks the staged text of a partly staged file, not its working-tree text', () => {
      const file = 'backend/libs/platform/cache/src/partial.ts';
      repo
        .write(file)
        .git('add', file)
        .git(
          '-c',
          'user.email=fixture@example.com',
          '-c',
          'user.name=Fixture',
          'commit',
          '-qm',
          'base',
        )
        .write(file, `export class Sample {}\n${LOOSE_FUNCTION}`)
        .git('add', file)
        .write(file, 'export class Sample {}\n');

      assert.equal(repo.check('--staged').status, 1);

      repo
        .git('reset', '-q', file)
        .write(file, 'export class Sample {}\nexport class Other {}\n')
        .git('add', file);
      repo.write(
        file,
        `export class Sample {}\nexport class Other {}\n${LOOSE_FUNCTION}`,
      );

      assert.equal(repo.check('--staged').status, 0);
    });

    it('checks a staged file that was then deleted from the working tree', () => {
      const file = 'backend/libs/platform/cache/src/removed.ts';
      repo.write(file, LOOSE_FUNCTION).git('add', file);
      rmSync(join(repo.root, file));

      assert.equal(repo.check('--staged').status, 1);
    });
  });

  describe('integration tests', () => {
    it('rejects a *.integration.spec.ts file', () => {
      repo.write(
        'backend/libs/platform/cache/src/__tests__/store.integration.spec.ts',
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /store\.integration\.spec\.ts: .*\*\.int\.spec\.ts/);
    });

    it('accepts *.int.spec.ts and *.spec.ts in __tests__', () => {
      repo
        .write('backend/libs/platform/cache/src/__tests__/store.int.spec.ts')
        .write('backend/libs/platform/cache/src/__tests__/store.spec.ts');

      assert.equal(repo.check().status, 0);
    });

    it('rejects the old -spec.ts and .test.ts suffixes', () => {
      repo
        .write('backend/libs/platform/cache/src/__tests__/store.int-spec.ts')
        .write('backend/infra/scripts/__tests__/plan.test.ts');

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /store\.int-spec\.ts: tests end in \.spec\.ts/);
      assert.match(output, /plan\.test\.ts: tests end in \.spec\.ts/);
    });
  });

  describe('end-to-end tests', () => {
    it('rejects an e2e suite inside an app', () => {
      repo.write('backend/apps/tasks/e2e/tasks-routes.e2e.spec.ts');

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(
        output,
        /tasks-routes\.e2e\.spec\.ts: end-to-end suites live only in backend\/e2e\//,
      );
    });

    it('accepts an e2e suite in backend/e2e', () => {
      repo.write(
        'backend/e2e/platform-flow/src/__tests__/platform-flow.e2e.spec.ts',
      );

      assert.equal(repo.check().status, 0);
    });

    it('rejects an integration suite in backend/e2e', () => {
      repo.write(
        'backend/e2e/platform-flow/src/__tests__/onboarding.int.spec.ts',
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(
        output,
        /onboarding\.int\.spec\.ts: backend\/e2e\/ holds complete flows only/,
      );
    });
  });

  describe('options files', () => {
    it('rejects a *.options.ts file', () => {
      repo.write('backend/libs/platform/cache/src/store.options.ts');

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /store\.options\.ts: .*\*-options\.ts/);
    });

    it('accepts a *-options.ts file', () => {
      repo.write('backend/libs/platform/cache/src/store-options.ts');

      assert.equal(repo.check().status, 0);
    });
  });

  describe('NestJS outside src/nest', () => {
    it('rejects @nestjs/* in the core of a platform library', () => {
      repo.write(
        'backend/libs/platform/cache/src/cache.service.ts',
        "import { Injectable } from '@nestjs/common';\nexport class CacheService {}\n",
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /cache\.service\.ts: outside src\/nest\//);
    });

    it('rejects a @platform/<lib>/nest sub-entry in the core', () => {
      repo.write(
        'backend/libs/platform/messaging/src/relay.ts',
        "import { SchedulingModule } from '@platform/scheduling/nest';\nexport class Relay {}\n",
      );

      assert.equal(repo.check().status, 1);
    });

    it('rejects a dynamic import of @nestjs/* in the core', () => {
      repo.write(
        'backend/libs/contracts/platform/src/kit/route-loader.ts',
        "export class RouteLoader {\n  load() {\n    return import('@nestjs/core');\n  }\n}\n",
      );

      assert.equal(repo.check().status, 1);
    });

    it('rejects @nestjs/* in a test outside src/nest', () => {
      repo.write(
        'backend/libs/platform/cache/src/__tests__/cache.spec.ts',
        "import { Test } from '@nestjs/testing';\n",
      );

      assert.equal(repo.check().status, 1);
    });

    it('accepts @nestjs/* inside src/nest', () => {
      repo.write(
        'backend/libs/platform/cache/src/nest/cache.module.ts',
        "import { Module } from '@nestjs/common';\nexport class CacheModule {}\n",
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts @nestjs/* in an app', () => {
      repo.write(
        'backend/apps/identity/src/identity-service.module.ts',
        "import { Module } from '@nestjs/common';\nexport class IdentityServiceModule {}\n",
      );

      assert.equal(repo.check().status, 0);
    });
  });

  describe('loose functions', () => {
    it('rejects an exported function in a platform file', () => {
      repo.write(
        'backend/libs/platform/cache/src/jittered-ttl.ts',
        LOOSE_FUNCTION,
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /jittered-ttl\.ts: exports loose functions/);
    });

    it('accepts the define* factories of contracts', () => {
      repo.write(
        'backend/libs/contracts/platform/src/kit/define-route.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts the env.ts schemas', () => {
      repo.write('backend/libs/platform/config/src/env.ts', LOOSE_FUNCTION);

      assert.equal(repo.check().status, 0);
    });

    it('accepts secret() of config', () => {
      repo.write('backend/libs/platform/config/src/secret.ts', LOOSE_FUNCTION);

      assert.equal(repo.check().status, 0);
    });

    it('accepts defineErrorCatalog in kit/error-catalog.ts', () => {
      repo.write(
        'backend/libs/contracts/platform/src/kit/error-catalog.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts main() of a tool', () => {
      repo.write('backend/tools/contracts-export/src/main.ts', LOOSE_FUNCTION);

      assert.equal(repo.check().status, 0);
    });

    it('rejects a loose function in another config file', () => {
      repo.write(
        'backend/libs/platform/config/src/config-loader.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 1);
    });

    it('accepts the field-errors DSL utilities of contracts', () => {
      repo.write(
        'backend/libs/contracts/platform/src/kit/field-errors.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts the message-definition DSL utilities of contracts', () => {
      repo.write(
        'backend/libs/contracts/platform/src/kit/message-definition.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts the parameterized pagination schema of contracts', () => {
      repo.write(
        'backend/libs/contracts/platform/src/schemas/pagination.schema.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts the call-outcome.ts guards', () => {
      repo.write(
        'backend/libs/platform/primitives/src/call-outcome.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts the messaging topology factory', () => {
      repo.write(
        'backend/libs/platform/messaging/src/topology/contract-topology.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('accepts the Audited decorator of persistence', () => {
      repo.write(
        'backend/libs/platform/persistence/src/metadata/entity-metadata.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 0);
    });

    it('rejects a loose function in a kit file that is not define*', () => {
      repo.write(
        'backend/libs/contracts/platform/src/kit/query-params.ts',
        LOOSE_FUNCTION,
      );

      assert.equal(repo.check().status, 1);
    });
  });

  describe('layer imports', () => {
    const USE_CASE =
      'backend/apps/tasks/src/modules/tasks/application/close-task.use-case.ts';
    const DOMAIN = 'backend/apps/tasks/src/modules/tasks/domain/task.ts';

    it('accepts a use case that imports only Injectable from NestJS', () => {
      repo.write(
        USE_CASE,
        "import { Injectable } from '@nestjs/common';\nimport { Clock } from '@platform/kernel';\n@Injectable()\nexport class CloseTaskUseCase {}\n",
      );

      assert.equal(repo.check().status, 0);
    });

    it('rejects a use case that imports TypeORM or a platform adapter', () => {
      repo.write(
        USE_CASE,
        "import { Injectable } from '@nestjs/common';\nimport { DataSource } from 'typeorm';\n@Injectable()\nexport class CloseTaskUseCase {}\n",
      );
      repo.write(
        'backend/apps/tasks/src/modules/tasks/application/task-view.ts',
        "import { TypeOrmOutboxStore } from '@platform/adapters-postgres';\nexport class TaskView {}\n",
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(
        output,
        /close-task\.use-case\.ts: application\/ does not import TypeORM/,
      );
      assert.match(
        output,
        /task-view\.ts: application\/ does not import TypeORM/,
      );
    });

    it('rejects a use case that imports Inject', () => {
      repo.write(
        USE_CASE,
        "import { Inject, Injectable } from '@nestjs/common';\nexport class CloseTaskUseCase {}\n",
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /application\/ imports from NestJS only/);
    });

    it('rejects a use case that imports another NestJS package', () => {
      repo.write(
        USE_CASE,
        "import type { ModuleRef } from '@nestjs/core';\nexport class CloseTaskUseCase {}\n",
      );

      assert.equal(repo.check().status, 1);
    });

    it('accepts a domain file that imports the kernel, the contracts and its own folder', () => {
      repo.write(
        DOMAIN,
        "import { DomainError } from '@platform/kernel';\nimport type {\n  TaskStatus,\n} from '@contracts/tasks';\nimport { TaskId } from './task-id.ts';\nexport class Task {}\n",
      );

      assert.equal(repo.check().status, 0);
    });

    it('rejects a domain file that imports @platform/persistence', () => {
      repo.write(
        DOMAIN,
        "import { ShardScope } from '@platform/persistence';\nexport class Task {}\n",
      );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(
        output,
        /domain\/ and ports\/ import only @platform\/kernel and @contracts\/\*, not @platform\/persistence/,
      );
    });

    it('rejects a domain file that imports a module index exporting application, adapter or handler code', () => {
      repo
        .write(
          'backend/apps/tasks/src/modules/projects/index.ts',
          "export { ProjectPolicy } from './domain/project-policy.ts';\nexport { ProjectsFacade } from './application/projects.facade.ts';\n",
        )
        .write(
          DOMAIN,
          "import { ProjectPolicy } from '../../projects/index.ts';\nexport class Task {}\n",
        );

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(
        output,
        /domain\/ imports a module index that exports application, adapter or handler code: \.\.\/\.\.\/projects\/index\.ts/,
      );
    });

    it('accepts a domain file that imports a module index exporting only domain code, or its domain file', () => {
      repo
        .write(
          'backend/apps/tasks/src/modules/projects/index.ts',
          "export { ProjectPolicy } from './domain/project-policy.ts';\nexport type { ProjectState } from './domain/project.ts';\n",
        )
        .write(
          'backend/apps/tasks/src/modules/members/index.ts',
          "export { MembersFacade } from './application/members.facade.ts';\n",
        )
        .write(
          DOMAIN,
          "import { ProjectPolicy } from '../../projects/index.ts';\nimport { MemberRole } from '../../members/domain/member-role.ts';\nexport class Task {}\n",
        );

      assert.equal(repo.check().status, 0);
    });

    it('rejects a domain file that imports a Node built-in', () => {
      repo.write(
        DOMAIN,
        "import { createHmac } from 'node:crypto';\nexport class Task {}\n",
      );

      assert.equal(repo.check().status, 1);
    });

    it('checks only the lines added with --changed', () => {
      repo
        .write(
          DOMAIN,
          "import { randomUUID } from 'node:crypto';\nexport class Task {}\n",
        )
        .git('add', '.')
        .git(
          '-c',
          'user.email=fixture@example.com',
          '-c',
          'user.name=Fixture',
          'commit',
          '-qm',
          'base',
        )
        .write(
          DOMAIN,
          "import { randomUUID } from 'node:crypto';\nexport class Task {}\nexport const OTHER = 1;\n",
        );

      assert.equal(repo.check('--changed').status, 0);
    });
  });

  describe('service and module layout', () => {
    const MODULE = 'backend/apps/tasks/src/modules/tasks';

    it('accepts the service and module layout', () => {
      repo
        .write(
          'backend/apps/tasks/src/tasks.service.ts',
          'export const tasksService = {};\n',
        )
        .write(
          'backend/apps/tasks/src/tasks-service.module.ts',
          'export class TasksServiceModule {}\n',
        )
        .write('backend/apps/tasks/src/entrypoints/http.ts', 'await start();\n')
        .write(`${MODULE}/tasks.module.ts`, 'export class TasksModule {}\n')
        .write(
          `${MODULE}/handlers/tasks.controller.ts`,
          'export class TasksController {}\n',
        )
        .write(
          `${MODULE}/handlers/purge-tasks.job.ts`,
          'export class PurgeTasksJob {}\n',
        )
        .write(
          `${MODULE}/adapters/typeorm-task.repository.ts`,
          'export class TypeOrmTaskRepository {}\n',
        )
        .write(
          `${MODULE}/application/sagas/close-task/close-task.saga.ts`,
          'export class CloseTaskSaga {}\n',
        );

      assert.equal(repo.check().status, 0);
    });

    it('rejects a loose file in src/ of a service', () => {
      repo.write('backend/apps/tasks/src/main.ts', 'await start();\n');

      const { status, output } = repo.check();

      assert.equal(status, 1);
      assert.match(output, /src\/ of a service holds only/);
    });

    it('rejects a folder that is not a service folder', () => {
      repo.write(
        'backend/apps/tasks/src/database/shard-migrations.ts',
        'export const migrations = [];\n',
      );

      assert.match(
        repo.check().output,
        /src\/database\/ is not a service folder/,
      );
    });

    it('rejects the presentation and infrastructure layers', () => {
      repo
        .write(
          `${MODULE}/presentation/tasks.controller.ts`,
          'export class TasksController {}\n',
        )
        .write(
          `${MODULE}/infrastructure/typeorm-task.repository.ts`,
          'export class TypeOrmTaskRepository {}\n',
        );

      const { output } = repo.check();

      assert.match(output, /presentation\/ is not a module layer/);
      assert.match(output, /infrastructure\/ is not a module layer/);
    });

    it('rejects a handler in a sub-folder of handlers/', () => {
      repo.write(
        `${MODULE}/handlers/http/tasks.controller.ts`,
        'export class TasksController {}\n',
      );

      assert.match(
        repo.check().output,
        /a handler sits directly in handlers\//,
      );
    });

    it('rejects a file in handlers/ without a handler suffix', () => {
      repo.write(
        `${MODULE}/handlers/tasks.helpers.ts`,
        'export class TaskHelpers {}\n',
      );

      assert.match(
        repo.check().output,
        /a handler sits directly in handlers\//,
      );
    });

    it('rejects a queries folder in application/', () => {
      repo.write(
        `${MODULE}/application/queries/get-task.query.ts`,
        'export class GetTaskQuery {}\n',
      );

      assert.match(
        repo.check().output,
        /application\/queries\/ is not an application folder/,
      );
    });

    it('rejects a use-cases folder, since use cases sit flat in application/', () => {
      repo.write(
        `${MODULE}/application/use-cases/close-task.use-case.ts`,
        'export class CloseTaskUseCase {}\n',
      );

      assert.match(
        repo.check().output,
        /application\/use-cases\/ is not an application folder/,
      );
    });

    it('rejects an adapters sub-folder other than entities/ and migrations/', () => {
      repo.write(
        `${MODULE}/adapters/persistence/typeorm-task.repository.ts`,
        'export class TypeOrmTaskRepository {}\n',
      );

      assert.match(
        repo.check().output,
        /adapters\/persistence\/ is not an adapter folder/,
      );
    });

    it('accepts entities and migrations under adapters/ and ports at the module root', () => {
      repo
        .write(
          `${MODULE}/adapters/entities/task.entity.ts`,
          'export class TaskEntity {}\n',
        )
        .write(
          `${MODULE}/ports/task.repository.ts`,
          "import type { Task } from '../domain/task.ts';\nexport abstract class TaskRepository {}\n",
        );

      assert.equal(repo.check().status, 0);
    });

    it('lets only a domain service or policy import a port', () => {
      repo
        .write(
          `${MODULE}/domain/task.ts`,
          "import type { TaskRepository } from '../ports/task.repository.ts';\nexport class Task {}\n",
        )
        .write(
          `${MODULE}/domain/task-numbering.service.ts`,
          "import type { TaskRepository } from '../ports/task.repository.ts';\nexport class TaskNumberingService {}\n",
        );

      const { output } = repo.check();

      assert.match(
        output,
        /domain\/task\.ts: inside domain\/, only a \*\.service\.ts or \*\.policy\.ts imports ports/,
      );
      assert.doesNotMatch(output, /task-numbering\.service\.ts: inside domain/);
    });

    it('keeps ports free of application code', () => {
      repo.write(
        `${MODULE}/ports/task.repository.ts`,
        "import type { TaskView } from '../application/task-views.ts';\nexport abstract class TaskRepository {}\n",
      );

      assert.match(
        repo.check().output,
        /domain\/ and ports\/ do not depend on application\//,
      );
    });

    it('accepts an internal call handler in its .internal.ts file', () => {
      repo.write(
        `${MODULE}/handlers/tasks.internal.ts`,
        'export class TasksInternalHandler {}\n',
      );

      assert.equal(repo.check().status, 0);
    });

    it('rejects a file not named after its class', () => {
      repo.write(
        `${MODULE}/application/task-view.ts`,
        'export class TaskViews {}\n',
      );

      assert.match(
        repo.check().output,
        /the file is named after its class: TaskViews/,
      );
    });

    it('rejects two public classes in one file', () => {
      repo.write(
        `${MODULE}/domain/task.ts`,
        'export class Task {}\nexport class NewTask {}\n',
      );

      assert.match(
        repo.check().output,
        /one public class per file, found Task, NewTask/,
      );
    });
  });

  describe('existing placement rules', () => {
    it('rejects src/lib', () => {
      repo.write('backend/libs/platform/cache/src/lib/cache.ts');

      assert.equal(repo.check().status, 1);
    });

    it('accepts code directly in src', () => {
      repo.write('backend/libs/platform/cache/src/cache.ts');

      assert.equal(repo.check().status, 0);
    });

    it('rejects a test outside __tests__', () => {
      repo.write('backend/libs/platform/cache/src/cache.spec.ts');

      assert.equal(repo.check().status, 1);
    });
  });
});
