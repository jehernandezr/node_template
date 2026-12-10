#!/usr/bin/env node
/**
 * Checks the rules of backend-structure, backend-code and backend-testing.
 * Usage: node check-structure.mjs [--all | --changed | --staged] [repository root]
 *   --changed (default) checks only the files changed against HEAD, including new ones.
 *   --staged checks only the files staged for the next commit, as the pre-commit hook does.
 *   --all checks all of backend/.
 * Exits with code 1 and the list of violations if it finds any.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

class BackendStructureCheck {
  static IGNORED_DIRS = new Set([
    'node_modules',
    '.git',
    '.nx',
    'coverage',
    'out-tsc',
  ]);
  static TEST_FILE = /\.spec\.ts$/;
  /** The old test suffixes: every test ends in `.spec.ts`, an integration one in `.int.spec.ts`. */
  static MISNAMED_TEST = /(-spec|\.test)\.ts$/;
  static INFRA_IN_DOMAIN =
    /from\s+['"](@nestjs\/|typeorm|pg['"/]|@aws-sdk\/|iovalkey|express)/;
  static OUTER_LAYER = /from\s+['"](\.\.\/)+(adapters|handlers)\//;
  /** Every module an import, export or dynamic import names, with what it binds. */
  static MODULE_REFERENCE =
    /(?:\b(?:import|export)\s+(?:type\s+)?([^'";]*?)\s*from\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g;
  /** The packages `domain/` may name: the kernel and the contracts. Relative imports stay inside the service. */
  static DOMAIN_PACKAGE = /^(@platform\/kernel|@contracts\/[\w-]+)$/;
  /** A module index that re-exports code of an outer layer. */
  static OUTER_LAYER_EXPORT =
    /\bfrom\s+['"]\.\/(application|adapters|handlers)\//;
  /** Infrastructure that `application/` never imports: it reaches the outside only through ports. */
  static INFRA_IN_APPLICATION =
    /from\s+['"](typeorm|pg['"/]|@aws-sdk\/|iovalkey|express|@platform\/adapters-[\w-]+|@platform\/http)/;
  /** The only NestJS import of `application/`: the decorator that marks a use case as a provider. */
  static APPLICATION_NEST_IMPORT = /^\{\s*Injectable\s*,?\s*\}$/;
  /** Integration tests: the suffix is `.int.spec.ts`; `*.integration.spec.ts` would run as a unit test. */
  static MISNAMED_INTEGRATION_TEST = /\.integration\.spec\.ts$/;
  /** Options files are named `*-options.ts`, like every other compound name. */
  static DOTTED_OPTIONS_FILE = /\.options\.ts$/;
  /** The library core does not know NestJS: only `src/nest/` imports it. */
  static NEST_GUARDED_AREA =
    /^backend\/libs\/(platform|contracts|shared)\/.+\.ts$/;
  static NEST_FOLDER = /\/src\/nest\//;
  static NEST_IMPORT =
    /(?:from|import)\s*\(?\s*['"](?:@nestjs\/[^'"]*|@platform\/[\w-]+\/nest)['"]/;
  /** Files where an exported function is the declared shape of the API, not a loose script. */
  static FUNCTION_EXCEPTIONS = [
    {
      pattern: /^backend\/libs\/contracts\/[^/]+\/src\/kit\/define-[\w-]+\.ts$/,
      reason: 'declarative define* factories of contracts',
    },
    {
      pattern: /^backend\/libs\/contracts\/[^/]+\/src\/kit\/error-catalog\.ts$/,
      reason: 'defineErrorCatalog of contracts',
    },
    {
      pattern: /^backend\/libs\/platform\/config\/src\/(env|secret)\.ts$/,
      reason: 'zod schemas of env.ts and secret()',
    },
    {
      pattern: /^backend\/tools\/[^/]+\/src\/main\.ts$/,
      reason: 'main() of the tools',
    },
    {
      pattern:
        /^backend\/libs\/contracts\/platform\/src\/kit\/field-errors\.ts$/,
      reason: 'contract DSL utilities',
    },
    {
      pattern:
        /^backend\/libs\/contracts\/platform\/src\/kit\/message-definition\.ts$/,
      reason: 'contract DSL utilities',
    },
    {
      pattern:
        /^backend\/libs\/contracts\/platform\/src\/schemas\/pagination\.schema\.ts$/,
      reason: 'parameterized zod schema of the contract DSL',
    },
    {
      pattern: /^backend\/libs\/platform\/primitives\/src\/call-outcome\.ts$/,
      reason: 'pure type guards',
    },
    {
      pattern:
        /^backend\/libs\/platform\/messaging\/src\/topology\/contract-topology\.ts$/,
      reason: 'declarative topology factory over contracts',
    },
    {
      pattern:
        /^backend\/libs\/platform\/persistence\/src\/metadata\/entity-metadata\.ts$/,
      reason: 'Audited decorator and its reader',
    },
  ];
  /** A file of a service: `backend/apps/<service>/src/<rest>`. */
  static APP_SOURCE = /^backend\/apps\/([\w-]+)\/src\/(.+)$/;
  /** What a service's `src/` holds besides its four root files. */
  static APP_FOLDERS = new Set([
    'entrypoints',
    'shared',
    'modules',
    '__tests__',
  ]);
  /** What a module holds besides its module file, its config sections and its index. */
  static MODULE_FOLDERS = new Set([
    'domain',
    'ports',
    'application',
    'adapters',
    'handlers',
    '__tests__',
  ]);
  static MODULE_ROOT_FILE = /^(index|[\w-]+\.module|[\w-]+\.config)\.ts$/;
  /** A handler file sits directly in handlers/ and its suffix says its kind. */
  static HANDLER_FILE =
    /^[\w-]+\.(controller|internal|consumer|listener|job|task)\.ts$/;
  static APPLICATION_FOLDERS = new Set(['sagas', '__tests__']);
  /** The only sub-folders of adapters/: everything else sits flat, named by technology and role. */
  static ADAPTER_FOLDERS = new Set(['entities', 'migrations', '__tests__']);
  /** The two layers of a module's core: they may import each other, and nothing outside them. */
  static CORE_FILE = /\/modules\/[\w-]+\/(domain|ports)\//;
  /** Inside domain/, only a domain service or policy receives ports. */
  static PORT_USER_FILE = /\.(service|policy)\.ts$/;
  static PORT_IMPORT = /from\s+['"](\.\.\/)+ports\//;
  /** Every exported class of a source, abstract or not. */
  static EXPORTED_CLASS =
    /^export\s+(?:default\s+)?(?:abstract\s+)?class\s+(\w+)/gm;
  static LOOSE_EXPORTED_FUNCTION =
    /^export\s+(async\s+)?function\s+\w+|^export\s+const\s+\w+\s*(:[^=]+)?=\s*(async\s+)?(\([^)]*\)|\w+)\s*=>/m;

  constructor(root, mode) {
    this.root = root;
    this.mode = mode;
    this.violations = [];
  }

  run() {
    const files =
      this.mode === '--all'
        ? this.allBackendFiles()
        : this.changedBackendFiles();
    for (const file of files) this.checkFile(file);
    if (this.mode === '--all') this.checkTree();
    return this.violations;
  }

  changedBackendFiles() {
    const git = (args) =>
      execFileSync('git', args, { cwd: this.root, encoding: 'utf8' })
        .split('\n')
        .filter(Boolean);
    const changed = new Set(
      this.mode === '--staged'
        ? git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
        : [
            ...git(['diff', '--name-only', '--diff-filter=ACMR', 'HEAD']),
            ...git(['ls-files', '--others', '--exclude-standard']),
          ],
    );
    return [...changed].filter(
      (f) =>
        f.startsWith('backend/') &&
        (this.mode === '--staged' || existsSync(join(this.root, f))),
    );
  }

  /** Tracked or new files of backend/ only: ignored artifacts do not count as code. */
  allBackendFiles() {
    return execFileSync(
      'git',
      ['ls-files', '-co', '--exclude-standard', 'backend/'],
      { cwd: this.root, encoding: 'utf8' },
    )
      .split('\n')
      .filter((f) => f && existsSync(join(this.root, f)));
  }

  checkFile(file) {
    const inCodeProject = /^backend\/(libs|apps|tools|e2e)\//.test(file);
    if (inCodeProject && /\/src\/lib\//.test(file)) {
      this.add(file, 'code goes directly in src/, without src/lib/');
    }
    if (
      BackendStructureCheck.TEST_FILE.test(file) &&
      !/\/__tests__\//.test(file)
    ) {
      this.add(
        file,
        'tests go in a __tests__/ folder next to the code they test',
      );
    }
    if (/\.int\.spec\.ts$/.test(file) && /^backend\/e2e\//.test(file)) {
      this.add(
        file,
        'backend/e2e/ holds complete flows only: a part of a flow is an integration test (*.int.spec.ts) of its app',
      );
    }
    if (/\.e2e\.spec\.ts$/.test(file) && !/^backend\/e2e\//.test(file)) {
      this.add(
        file,
        'end-to-end suites live only in backend/e2e/: a test of one app over HTTP is an integration test (*.int.spec.ts)',
      );
    }
    if (
      inCodeProject &&
      /\/src\/(.+\/)?(testing|test|support)\//.test(file) &&
      !/\/__tests__\//.test(file)
    ) {
      this.add(
        file,
        'test utilities go in __tests__/utils, not in a separate testing folder',
      );
    }
    if (/^backend\/libs\/.+\/package\.json$/.test(file)) {
      this.add(
        file,
        'libraries have no package.json: they are imported through TypeScript aliases',
      );
    }
    if (inCodeProject && /\/dist\//.test(file)) {
      this.add(
        file,
        'each app build goes in backend/dist/<app>, never inside a project',
      );
    }
    if (BackendStructureCheck.MISNAMED_INTEGRATION_TEST.test(file)) {
      this.add(
        file,
        'integration tests are named *.int.spec.ts: *.integration.spec.ts would run as a unit test',
      );
    }
    if (BackendStructureCheck.MISNAMED_TEST.test(file)) {
      this.add(
        file,
        'tests end in .spec.ts: .int.spec.ts for integration, .contract.spec.ts for a port contract, .e2e.spec.ts for an end-to-end flow',
      );
    }
    if (BackendStructureCheck.DOTTED_OPTIONS_FILE.test(file)) {
      this.add(file, 'options files are named *-options.ts, not *.options.ts');
    }
    if (file.endsWith('.ts')) this.checkNestBoundary(file);
    if (file.endsWith('.ts') && !BackendStructureCheck.TEST_FILE.test(file))
      this.checkSource(file);
    if (file.endsWith('.ts')) this.checkServiceLayout(file);
    if (
      file.endsWith('.ts') &&
      /^backend\/apps\//.test(file) &&
      !/\/(__tests__|migrations)\//.test(file)
    )
      this.checkClassFileName(file);
  }

  /**
   * The folders of a service and of its modules: four root files and `entrypoints/`, `shared/` and
   * `modules/` in `src/`; `domain/`, `application/`, `adapters/` and `handlers/` in a module, with fixed sub-folders
   * for `application/` and handler files directly in `handlers/`, named by kind.
   */
  checkServiceLayout(file) {
    const match = BackendStructureCheck.APP_SOURCE.exec(file);
    if (!match) return;
    const [, service, rest] = match;
    const parts = rest.split('/');
    if (parts.length === 1) {
      const allowed = [
        `${service}.service.ts`,
        `${service}-service.module.ts`,
        `${service}.config.ts`,
        `${service}.settings.ts`,
      ];
      if (!allowed.includes(parts[0])) {
        this.add(
          file,
          `src/ of a service holds only ${allowed.join(', ')} and the entrypoints/, shared/ and modules/ folders`,
        );
      }
      return;
    }
    if (!BackendStructureCheck.APP_FOLDERS.has(parts[0])) {
      this.add(
        file,
        `src/${parts[0]}/ is not a service folder: use entrypoints/, shared/ or modules/<module>/`,
      );
      return;
    }
    if (parts[0] !== 'modules' || parts.length < 3) return;
    const [, , layer, sub] = parts;
    if (parts.length === 3) {
      if (!BackendStructureCheck.MODULE_ROOT_FILE.test(layer)) {
        this.add(
          file,
          'a module root holds only its *.module.ts, its *.config.ts sections and index.ts',
        );
      }
      return;
    }
    if (!BackendStructureCheck.MODULE_FOLDERS.has(layer)) {
      this.add(
        file,
        `${layer}/ is not a module layer: use domain/, ports/, application/, adapters/ or handlers/`,
      );
      return;
    }
    if (
      layer === 'handlers' &&
      sub !== '__tests__' &&
      (parts.length > 4 || !BackendStructureCheck.HANDLER_FILE.test(sub))
    ) {
      this.add(
        file,
        'a handler sits directly in handlers/ as *.controller.ts, *.internal.ts, *.consumer.ts, *.listener.ts, *.job.ts or *.task.ts',
      );
    }
    if (
      layer === 'application' &&
      parts.length > 4 &&
      !BackendStructureCheck.APPLICATION_FOLDERS.has(sub)
    ) {
      this.add(
        file,
        `application/${sub}/ is not an application folder: use cases sit flat in application/, sagas in sagas/<saga>/`,
      );
    }
    if (
      layer === 'adapters' &&
      parts.length > 4 &&
      !BackendStructureCheck.ADAPTER_FOLDERS.has(sub)
    ) {
      this.add(
        file,
        `adapters/${sub}/ is not an adapter folder: adapters sit flat, named by technology and role; only entities/ and migrations/ are folders`,
      );
    }
  }

  /**
   * One public class per file, and the file is that class in kebab case: without dashes, dots and case, the file
   * name and the class name are the same word (`TypeOrmTaskRepository` in `typeorm-task.repository.ts`). An internal
   * call handler is the one alias: `TasksInternalHandler` goes in `tasks.internal.ts`.
   */
  checkClassFileName(file) {
    const name = file.split('/').pop();
    if (name === 'index.ts') return;
    const text = readFileSync(join(this.root, file), 'utf8');
    const classes = [
      ...text.matchAll(BackendStructureCheck.EXPORTED_CLASS),
    ].map((match) => match[1]);
    if (classes.length === 0) return;
    if (classes.length > 1) {
      this.add(file, `one public class per file, found ${classes.join(', ')}`);
      return;
    }
    const word = (value) => value.toLowerCase().replace(/[-._]/g, '');
    const base = name
      .replace(/\.ts$/, '')
      .replace(/\.internal$/, '.internal-handler');
    if (word(base) !== word(classes[0])) {
      this.add(
        file,
        `the file is named after its class: ${classes[0]} goes in a file whose name reads ${classes[0]} in kebab case`,
      );
    }
  }

  /**
   * With --changed only new lines count: moving a file does not force refactoring it,
   * but what is written today does follow the rules. A new untracked file is checked whole; one moved without
   * changes contributes no lines. With --staged only the index counts: the added lines come from the staged diff, so
   * unstaged edits of a partly staged file are left to the next commit.
   */
  sourceToCheck(file) {
    if (this.mode === '--all')
      return readFileSync(join(this.root, file), 'utf8');
    this.addedLines ??= this.readAddedLines();
    this.untracked ??= new Set(
      this.mode === '--staged'
        ? []
        : execFileSync(
            'git',
            ['ls-files', '--others', '--exclude-standard', 'backend/'],
            { cwd: this.root, encoding: 'utf8' },
          )
            .split('\n')
            .filter(Boolean),
    );
    return this.untracked.has(file)
      ? readFileSync(join(this.root, file), 'utf8')
      : (this.addedLines.get(file) ?? '');
  }

  /** A single diff of the whole tree, so git detects moved files as renames. */
  readAddedLines() {
    const diff = execFileSync(
      'git',
      this.mode === '--staged'
        ? ['diff', '--cached', '-U0', '-M', '--', 'backend/']
        : ['diff', '-U0', '-M', 'HEAD', '--', 'backend/'],
      {
        cwd: this.root,
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
      },
    );
    const added = new Map();
    let current = null;
    for (const line of diff.split('\n')) {
      if (line.startsWith('+++ ')) {
        current = line.startsWith('+++ b/') ? line.slice(6) : null;
        if (current) added.set(current, '');
      } else if (current && line.startsWith('+')) {
        added.set(current, `${added.get(current)}${line.slice(1)}\n`);
      }
    }
    return added;
  }

  /** Includes tests: those for Nest code live in src/nest/__tests__. */
  checkNestBoundary(file) {
    if (
      !BackendStructureCheck.NEST_GUARDED_AREA.test(file) ||
      BackendStructureCheck.NEST_FOLDER.test(file)
    )
      return;
    if (BackendStructureCheck.NEST_IMPORT.test(this.sourceToCheck(file))) {
      this.add(
        file,
        'outside src/nest/, do not import @nestjs/* or a @platform/<lib>/nest sub-entry',
      );
    }
  }

  checkSource(file) {
    const text = this.sourceToCheck(file);
    if (
      /\/domain\//.test(file) &&
      !/\/__tests__\//.test(file) &&
      !BackendStructureCheck.PORT_USER_FILE.test(file) &&
      BackendStructureCheck.PORT_IMPORT.test(text)
    ) {
      this.add(
        file,
        'inside domain/, only a *.service.ts or *.policy.ts imports ports/: aggregates and value objects get their data passed in',
      );
    }
    if (/\/domain\//.test(file) || BackendStructureCheck.CORE_FILE.test(file)) {
      if (BackendStructureCheck.INFRA_IN_DOMAIN.test(text)) {
        this.add(
          file,
          'domain/ and ports/ do not import NestJS, TypeORM, pg, AWS or other infrastructure',
        );
      }
      const foreign = /\/__tests__\//.test(file)
        ? []
        : this.packagesOf(text).filter(
            ({ module }) => !BackendStructureCheck.DOMAIN_PACKAGE.test(module),
          );
      if (foreign.length > 0) {
        this.add(
          file,
          `domain/ and ports/ import only @platform/kernel and @contracts/*, not ${foreign.map(({ module }) => module).join(', ')}`,
        );
      }
      const outerIndexes = /\/__tests__\//.test(file)
        ? []
        : this.outerLayerIndexes(file, text);
      if (outerIndexes.length > 0) {
        this.add(
          file,
          `domain/ imports a module index that exports application, adapter or handler code: ${outerIndexes.join(', ')}`,
        );
      }
      if (
        /from\s+['"](\.\.\/)+application\//.test(text) ||
        BackendStructureCheck.OUTER_LAYER.test(text)
      ) {
        this.add(
          file,
          'domain/ and ports/ do not depend on application/, adapters/ or handlers/',
        );
      }
    }
    if (
      /\/application\//.test(file) &&
      BackendStructureCheck.OUTER_LAYER.test(text)
    ) {
      this.add(file, 'application/ does not depend on adapters/ or handlers/');
    }
    if (
      /\/modules\/[\w-]+\/application\//.test(file) &&
      !/\/__tests__\//.test(file) &&
      BackendStructureCheck.INFRA_IN_APPLICATION.test(text)
    ) {
      this.add(
        file,
        'application/ does not import TypeORM, pg, AWS, Valkey, Express, HTTP or platform adapters: it reaches the outside through ports',
      );
    }
    if (/\/application\//.test(file)) {
      const nest = this.packagesOf(text).filter(
        ({ module, bindings }) =>
          module.startsWith('@nestjs/') &&
          !(
            module === '@nestjs/common' &&
            BackendStructureCheck.APPLICATION_NEST_IMPORT.test(bindings)
          ),
      );
      if (nest.length > 0) {
        this.add(
          file,
          'application/ imports from NestJS only { Injectable } of @nestjs/common',
        );
      }
    }
    const allowsFunctions =
      /\/(utils|__tests__|migrations)\//.test(file) ||
      /(index|\.config)\.ts$/.test(file) ||
      /\/src\/entrypoints\//.test(file) ||
      BackendStructureCheck.FUNCTION_EXCEPTIONS.some((e) =>
        e.pattern.test(file),
      );
    if (
      !allowsFunctions &&
      BackendStructureCheck.LOOSE_EXPORTED_FUNCTION.test(text)
    ) {
      this.add(
        file,
        'exports loose functions: behavior goes in classes with injected dependencies',
      );
    }
  }

  /**
   * The relative imports of a source that name a module `index` re-exporting `application/`, `adapters/` or
   * `handlers/` code. The index is read whole from the working tree.
   */
  outerLayerIndexes(file, text) {
    return [...text.matchAll(BackendStructureCheck.MODULE_REFERENCE)]
      .map((match) => match[2])
      .filter((module) => module.startsWith('.'))
      .filter((module) => {
        const target = join(dirname(file), module);
        const index = /(^|\/)index\.ts$/.test(target)
          ? target
          : join(target, 'index.ts');
        const full = join(this.root, index);
        return (
          /(^|\/)index\.ts$/.test(index) &&
          existsSync(full) &&
          statSync(full).isFile() &&
          BackendStructureCheck.OUTER_LAYER_EXPORT.test(
            readFileSync(full, 'utf8'),
          )
        );
      });
  }

  /** The packages a source names, without relative paths, each with the bindings of its statement. */
  packagesOf(text) {
    return [...text.matchAll(BackendStructureCheck.MODULE_REFERENCE)]
      .map((match) => ({ bindings: (match[1] ?? '').trim(), module: match[2] }))
      .filter(({ module }) => !module.startsWith('.'));
  }

  checkTree() {
    const nodeModules = [];
    const walk = (dir, depth) => {
      if (depth > 6) return;
      for (const name of readdirSync(dir)) {
        if (name === '.git' || name === '.claude') continue;
        const full = join(dir, name);
        if (!statSync(full).isDirectory()) continue;
        if (name === 'node_modules') {
          nodeModules.push(relative(this.root, full) || 'node_modules');
          continue;
        }
        walk(full, depth + 1);
      }
    };
    walk(this.root, 0);
    for (const area of ['libs', 'apps', 'tools', 'e2e']) {
      const base = join(this.root, 'backend', area);
      if (existsSync(base)) this.findDist(base);
    }
    if (nodeModules.length > 1) {
      this.add(
        nodeModules.join(', '),
        'there must be a single node_modules, at the root',
      );
    }
  }

  findDist(dir) {
    for (const name of readdirSync(dir)) {
      if (BackendStructureCheck.IGNORED_DIRS.has(name)) continue;
      const full = join(dir, name);
      if (!statSync(full).isDirectory()) continue;
      if (name === 'dist')
        this.add(
          relative(this.root, full),
          'each app build goes in backend/dist/<app>',
        );
      else this.findDist(full);
    }
  }

  add(file, rule) {
    this.violations.push(`${file}: ${rule}`);
  }
}

const args = process.argv.slice(2);
const mode = args.find((a) => a.startsWith('--')) ?? '--changed';
const root = args.find((a) => !a.startsWith('--')) ?? process.cwd();
const violations = new BackendStructureCheck(root, mode).run();
if (violations.length > 0) {
  console.error(
    `Backend rules violated (${violations.length}):\n- ${violations.join('\n- ')}`,
  );
  process.exit(1);
}
