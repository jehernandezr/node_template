import { readFileSync } from 'node:fs';

/**
 * Guards for review findings that kept coming back: Jest mocks instead of class doubles, collaborators built with
 * `new` outside the composition root, `@Global()` modules outside the platform, test harnesses that start their
 * own database server, module `index.ts` files that export a Nest module, shard scopes opened by a service, and
 * `undefined` used as the absence of a value. A
 * rule that could not be fixed
 * everywhere at once lists its remaining files in `eslint.baseline.json`; the list may only shrink.
 */
class GuardBaseline {
  static FILE = new URL('./eslint.baseline.json', import.meta.url);

  /**
   * @param {Record<string, string[]>} entries Files still allowed to break each rule, relative to `backend/`.
   */
  constructor(entries) {
    this.entries = entries;
  }

  /**
   * Reads the baseline next to this file.
   * @returns {GuardBaseline} The recorded exceptions.
   */
  static load() {
    return new GuardBaseline(
      JSON.parse(readFileSync(GuardBaseline.FILE, 'utf8')),
    );
  }

  /**
   * Tells whether a file is still allowed to break a rule.
   * @param {string} rule Rule name without the plugin prefix.
   * @param {string} filename Absolute or relative path of the linted file.
   * @returns {boolean} `true` when the baseline lists the file.
   */
  allows(rule, filename) {
    const file = filename.replaceAll('\\', '/');
    return (this.entries[rule] ?? []).some(
      (entry) => file.endsWith(`/backend/${entry}`) || file === entry,
    );
  }
}

/** The file kinds whose job is to build the object graph by hand. */
class CompositionFiles {
  static PATTERNS = [
    /\/__tests__\//,
    /\.spec\.ts$/,
    /\.module\.ts$/,
    /\/nest\//,
    /selector\.ts$/,
    /factory\.ts$/,
    /\/src\/entrypoints\/[\w-]+\.ts$/,
    /\/tools\/[^/]+\/src\/main\.ts$/,
  ];

  /**
   * Tells whether a file may build collaborators with `new`.
   * @param {string} filename Path of the linted file.
   * @returns {boolean} `true` for tests, Nest modules and wiring, selectors, factories and process entry points.
   */
  static includes(filename) {
    const file = filename.replaceAll('\\', '/');
    return CompositionFiles.PATTERNS.some((pattern) => pattern.test(file));
  }
}

/** Rejects `jest.fn`, `jest.spyOn`, `jest.mock` and their kin: a test double is a class that extends the port. */
class NoJestDoublesRule {
  static MEMBERS = new Set([
    'fn',
    'spyOn',
    'mock',
    'doMock',
    'unstable_mockModule',
    'mocked',
    'replaceProperty',
    'createMockFromModule',
  ]);

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      double:
        '`jest.{{member}}` is not used: write a class double that extends the port, or assert on an observable outcome.',
    },
  };

  /**
   * Reports every member access to a Jest mocking helper.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    return {
      MemberExpression(node) {
        if (
          node.object.type === 'Identifier' &&
          node.object.name === 'jest' &&
          node.property.type === 'Identifier' &&
          NoJestDoublesRule.MEMBERS.has(node.property.name)
        ) {
          context.report({
            node,
            messageId: 'double',
            data: { member: node.property.name },
          });
        }
      },
    };
  }
}

/**
 * Rejects `new` of an injectable collaborator (a use case, repository, facade, service, job, consumer, controller,
 * store, publisher, gateway, handler, client, relay, dispatcher, scheduler, fence or gate) outside the files that compose the
 * graph. The class is recognized by its name, which the naming rules of the backend fix.
 */
class NoNewCollaboratorRule {
  static PLATFORM_GLOBALS = new Set(['AbortController']);
  static ROLE =
    /^[A-Z][A-Za-z0-9]*(UseCase|Repository|Facade|Service|Job|Consumer|Controller|Store|Publisher|Gateway|Handler|Client|Relay|Dispatcher|Scheduler|Fence|Gate)$/;

  /**
   * @param {GuardBaseline} baseline Files still allowed to break the rule.
   */
  constructor(baseline) {
    this.baseline = baseline;
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        collaborator:
          '`new {{name}}` builds an injectable collaborator by hand: receive it through the constructor and let the Nest module, a selector or a factory build it.',
      },
    };
  }

  /**
   * Reports each construction of a collaborator outside the composition files.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    if (
      CompositionFiles.includes(context.filename) ||
      this.baseline.allows('no-new-collaborator', context.filename)
    ) {
      return {};
    }
    return {
      NewExpression(node) {
        if (
          node.callee.type === 'Identifier' &&
          NoNewCollaboratorRule.ROLE.test(node.callee.name) &&
          !NoNewCollaboratorRule.PLATFORM_GLOBALS.has(node.callee.name)
        ) {
          context.report({
            node,
            messageId: 'collaborator',
            data: { name: node.callee.name },
          });
        }
      },
    };
  }
}

/** Rejects `@Global()` outside `libs/platform`: a business module imports the modules it uses. */
class NoGlobalModuleRule {
  static PLATFORM = /\/libs\/platform\//;

  /**
   * @param {GuardBaseline} baseline Files still allowed to break the rule.
   */
  constructor(baseline) {
    this.baseline = baseline;
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        global:
          '`@Global()` is only for platform modules: import the module whose providers you use.',
      },
    };
  }

  /**
   * Reports each `@Global()` decorator outside the platform libraries.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      NoGlobalModuleRule.PLATFORM.test(file) ||
      this.baseline.allows('no-global-module', file)
    ) {
      return {};
    }
    return {
      Decorator(node) {
        const expression = node.expression;
        if (
          expression.type === 'CallExpression' &&
          expression.callee.type === 'Identifier' &&
          expression.callee.name === 'Global'
        ) {
          context.report({ node, messageId: 'global' });
        }
      },
    };
  }
}

/**
 * Rejects a test harness that starts its own PostgreSQL or Valkey container: suites share the servers the
 * Jest global setup starts and create their own databases on them. Only the hosts of a test that needs servers that do
 * not see each other start one.
 */
class NoOwnTestServerRule {
  static DEDICATED = [
    /\/adapters\/valkey\/src\/__tests__\/utils\/dedicated-valkey-host\.ts$/,
    /\/adapters\/valkey\/src\/__tests__\/utils\/valkey-cluster-test-server\.ts$/,
    /\/tenant-move\/src\/nest\/__tests__\/utils\/region-servers\.ts$/,
    /\/persistence\/src\/__tests__\/utils\/isolated-postgres-server\.ts$/,
  ];
  static DATABASE_IMAGE = /postgres|valkey|redis/i;

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      server:
        '`new {{name}}` starts a database server of its own: create databases on the shared server with `ShardedTestDatabase`, `TestDatabaseServer` or `ValkeyTestServer`, or pass a `DedicatedValkeyHost` when the test needs two servers and use `ValkeyClusterTestServer` for a cluster.',
    },
  };

  /**
   * Reports each PostgreSQL container, and each generic container of a database image, outside the dedicated hosts.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (NoOwnTestServerRule.DEDICATED.some((pattern) => pattern.test(file))) {
      return {};
    }
    return {
      NewExpression(node) {
        if (node.callee.type !== 'Identifier') return;
        const name = node.callee.name;
        const image = node.arguments[0];
        const database =
          name === 'PostgreSqlContainer' ||
          (name === 'GenericContainer' &&
            image !== undefined &&
            NoOwnTestServerRule.DATABASE_IMAGE.test(
              context.sourceCode.getText(image),
            ));
        if (database) {
          context.report({ node, messageId: 'server', data: { name } });
        }
      },
    };
  }
}

/**
 * Rejects a module `index.ts` that re-exports a Nest module: the module's Nest class lives in `<module>.module.ts`, so
 * loading a facade never loads a module graph.
 */
class NoModuleInIndexRule {
  static INDEX = /\/modules\/[^/]+\/index\.ts$/;
  static NEST_MODULE = /\.module\.ts$/;

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      module:
        '`index.ts` exports facades and types only: import the Nest module from `<module>.module.ts`.',
    },
  };

  /**
   * Reports each re-export of a `*.module.ts` file from a module `index.ts`.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (!NoModuleInIndexRule.INDEX.test(file)) return {};
    const check = (node) => {
      if (NoModuleInIndexRule.NEST_MODULE.test(node.source?.value ?? '')) {
        context.report({ node, messageId: 'module' });
      }
    };
    return { ExportNamedDeclaration: check, ExportAllDeclaration: check };
  }
}

/**
 * Rejects a read of `NODE_ENV` outside the config library: `NODE_ENV` is `production` in every deployed environment,
 * so a safeguard or a check that depends on the environment reads `DEPLOY_ENVIRONMENT`. Setting it, as a
 * key of an environment object, is not a read.
 */
class NoNodeEnvReadRule {
  static CONFIG = /\/libs\/platform\/config\//;
  static VARIABLE = 'NODE_ENV';

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      read: '`NODE_ENV` is `production` in dev, staging and prod: read `DEPLOY_ENVIRONMENT` from `ServiceConfig` instead.',
    },
  };

  /**
   * Whether a property key names `NODE_ENV`: an identifier when not computed, or a string or a template literal
   * without expressions when computed.
   * @param {import('estree').Node} key The key node.
   * @param {boolean} computed Whether the key is in brackets.
   * @returns {boolean} True when the key is `NODE_ENV`.
   */
  static namesVariable(key, computed) {
    if (!computed) {
      return (
        key.type === 'Identifier' && key.name === NoNodeEnvReadRule.VARIABLE
      );
    }
    if (key.type === 'Literal') return key.value === NoNodeEnvReadRule.VARIABLE;
    return (
      key.type === 'TemplateLiteral' &&
      key.expressions.length === 0 &&
      key.quasis[0].value.cooked === NoNodeEnvReadRule.VARIABLE
    );
  }

  /**
   * Reports each read of `NODE_ENV` outside the config library: a member access by name, string or template key, and
   * a destructuring property with that key.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (NoNodeEnvReadRule.CONFIG.test(file)) return {};
    return {
      MemberExpression(node) {
        if (NoNodeEnvReadRule.namesVariable(node.property, node.computed)) {
          context.report({ node, messageId: 'read' });
        }
      },
      'ObjectPattern > Property'(node) {
        if (NoNodeEnvReadRule.namesVariable(node.key, node.computed)) {
          context.report({ node, messageId: 'read' });
        }
      },
    };
  }
}

/**
 * Rejects `setInterval` in the libraries outside `TimerScheduler`: periodic work is a `ScheduledJob`, and a
 * timer that lives with one connection or one call is armed through `TimerScheduler`. It covers the global, its
 * `globalThis` and `global` forms and the `timers` module.
 */
class NoBareIntervalRule {
  static LIBRARY = /\/libs\//;
  static SCHEDULER =
    /\/libs\/platform\/primitives\/src\/waiting\/timer-scheduler\.ts$/;
  static NAME = 'setInterval';
  static GLOBALS = new Set(['globalThis', 'global']);
  static TIMER_MODULES = new Set(['timers', 'node:timers']);

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      interval:
        'No `setInterval` in a library: periodic work extends `ScheduledJob`, and a per-connection or per-call timer uses `TimerScheduler`.',
    },
  };

  /**
   * Reports each unresolved reference to the global `setInterval`, each `setInterval` imported by name from the
   * `timers` module, and each `setInterval` member of a global object or of a `timers` module import.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      !NoBareIntervalRule.LIBRARY.test(file) ||
      NoBareIntervalRule.SCHEDULER.test(file)
    ) {
      return {};
    }
    const modules = new Set();
    const members = [];
    const report = (node) => context.report({ node, messageId: 'interval' });
    return {
      ImportDeclaration(node) {
        if (!NoBareIntervalRule.TIMER_MODULES.has(node.source.value)) return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== 'ImportSpecifier') {
            modules.add(specifier.local.name);
          } else if (specifier.imported.name === NoBareIntervalRule.NAME) {
            report(specifier);
          }
        }
      },
      MemberExpression(node) {
        if (
          !node.computed &&
          node.property.name === NoBareIntervalRule.NAME &&
          node.object.type === 'Identifier'
        ) {
          members.push(node);
        }
      },
      'Program:exit'(program) {
        const scope = context.sourceCode.getScope(program);
        for (const reference of scope.through) {
          if (reference.identifier.name === NoBareIntervalRule.NAME) {
            report(reference.identifier);
          }
        }
        for (const node of members) {
          if (
            NoBareIntervalRule.GLOBALS.has(node.object.name) ||
            modules.has(node.object.name)
          ) {
            report(node);
          }
        }
      },
    };
  }
}

/**
 * Rejects a raw SQL call (`query` or `createQueryBuilder` on a manager, runner or data source) outside the adapters of an
 * app module (`modules/<m>/adapters/`), the migrations, the tests and the platform libraries. A raw query
 * sees whatever tenant the transaction bound last, so it belongs next to the repositories that bind it.
 */
class NoRawQueryRule {
  static METHODS = new Set(['query', 'createQueryBuilder']);
  static ALLOWED = [
    /\/libs\/platform\//,
    /\/modules\/[\w-]+\/adapters\//,
    /\/migrations\//,
    /\.migration\.ts$/,
    /\/__tests__\//,
    /\.spec\.ts$/,
  ];

  constructor() {
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        raw: '`{{method}}` runs raw SQL outside the module adapters: move it into a `typeorm-*` repository or adapter in `adapters/`.',
      },
    };
  }

  /**
   * Reports each call of `query` or `createQueryBuilder` as a member outside the allowed folders.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (NoRawQueryRule.ALLOWED.some((pattern) => pattern.test(file))) {
      return {};
    }
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type === 'MemberExpression' &&
          !callee.computed &&
          NoRawQueryRule.METHODS.has(callee.property.name)
        ) {
          context.report({
            node,
            messageId: 'raw',
            data: { method: callee.property.name },
          });
        }
      },
    };
  }
}

/**
 * A length of time in milliseconds is read from `DurationMs` of `@platform/kernel`, never declared again as a
 * `SECOND_MS`, `MINUTE_MS`, `HOUR_MS` or `DAY_MS` constant or class field, nor written as the literal of an hour or a
 * day outside the tests.
 */
class NoLocalDurationRule {
  static KERNEL = /\/libs\/platform\/kernel\//;
  static NAME = /^(SECOND|MINUTE|HOUR|DAY)_MS$/;
  static TESTS = /\/__tests__\//;
  static LITERALS = new Set([3_600_000, 86_400_000]);

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      local:
        'Read lengths of time from `DurationMs` of `@platform/kernel` instead of declaring `{{name}}`.',
    },
  };

  /**
   * Reports each variable or class field named like a duration constant outside the kernel.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (NoLocalDurationRule.KERNEL.test(file)) return {};
    const check = (node, key) => {
      if (
        key?.type === 'Identifier' &&
        NoLocalDurationRule.NAME.test(key.name)
      ) {
        context.report({ node, messageId: 'local', data: { name: key.name } });
      }
    };
    const literals = !NoLocalDurationRule.TESTS.test(file);
    return {
      VariableDeclarator: (node) => check(node, node.id),
      PropertyDefinition: (node) => check(node, node.key),
      Literal: (node) => {
        if (literals && NoLocalDurationRule.LITERALS.has(node.value)) {
          context.report({
            node,
            messageId: 'local',
            data: { name: String(node.raw) },
          });
        }
      },
    };
  }
}

/**
 * Rejects `undefined` as the absence of a value: a return or property type with `| undefined` and `return undefined`.
 * A value that may not exist is `T | null`; `undefined` is only for an input a caller may omit, written `?:`.
 * Parameters, variables and type aliases are not checked, nor are tests.
 */
class NoUndefinedAbsenceRule {
  static TESTS = /(\/__tests__\/|\.spec\.ts$|\.d\.ts$)/;
  static PROPERTIES = new Set([
    'PropertyDefinition',
    'TSAbstractPropertyDefinition',
    'TSPropertySignature',
  ]);

  /**
   * @param {GuardBaseline} baseline Files still allowed to break the rule.
   */
  constructor(baseline) {
    this.baseline = baseline;
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        type: 'A value that may not exist is `T | null`, not `T | undefined`; `?:` is only for an input a caller may omit.',
        return:
          'Return `null` for a value that does not exist, not `undefined`.',
      },
    };
  }

  /**
   * Reports `undefined` in a union of a return or property type, and `return undefined`.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      NoUndefinedAbsenceRule.TESTS.test(file) ||
      this.baseline.allows('no-undefined-absence', file)
    ) {
      return {};
    }
    return {
      TSUndefinedKeyword(node) {
        if (
          node.parent?.type === 'TSUnionType' &&
          NoUndefinedAbsenceRule.isResultType(node)
        ) {
          context.report({ node, messageId: 'type' });
        }
      },
      ReturnStatement(node) {
        const argument = node.argument;
        if (argument?.type === 'Identifier' && argument.name === 'undefined') {
          context.report({ node, messageId: 'return' });
        }
      },
    };
  }

  /**
   * Tells whether a type node sits in the return type of a function or in the type of a property: the nearest type
   * annotation above it decides.
   * @param {import('estree').Node} node Type node.
   * @returns {boolean} `true` for a return or property type.
   */
  static isResultType(node) {
    let current = node.parent;
    while (current !== undefined && current !== null) {
      if (current.type === 'TSTypeAnnotation') {
        const owner = current.parent;
        return (
          owner?.returnType === current ||
          NoUndefinedAbsenceRule.PROPERTIES.has(owner?.type)
        );
      }
      current = current.parent;
    }
    return false;
  }
}

/**
 * Rejects shard scopes outside the platform libraries: the entry sets the tenant once and the repository
 * bases route by themselves, so a use case never opens a shard. Tests are not checked.
 */
class NoShardScopeRule {
  static PLATFORM = /\/libs\/platform\//;
  static TESTS = [/\/__tests__\//, /\.spec\.ts$/];
  static NAMES = new Set([
    'ShardScopes',
    'ShardScope',
    'inTenantShard',
    'inUserShard',
    'TenantContext',
  ]);

  /**
   * @param {GuardBaseline} baseline Files still allowed to break the rule.
   */
  constructor(baseline) {
    this.baseline = baseline;
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        scope:
          '`{{name}}` opens a shard outside the platform: the entry sets the tenant, repositories route by the context tenant, and another tenant or a user goes through `forTenant` or `forUser` on the port.',
      },
    };
  }

  /**
   * Reports each identifier that names a shard scope or the tenant context opener, once per import.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      NoShardScopeRule.PLATFORM.test(file) ||
      NoShardScopeRule.TESTS.some((pattern) => pattern.test(file)) ||
      this.baseline.allows('no-shard-scope', file)
    ) {
      return {};
    }
    return {
      Identifier(node) {
        if (!NoShardScopeRule.NAMES.has(node.name)) return;
        const parent = node.parent;
        if (
          parent?.type === 'ImportSpecifier' &&
          parent.local === node &&
          parent.imported !== node
        ) {
          return;
        }
        context.report({ node, messageId: 'scope', data: { name: node.name } });
      },
    };
  }
}

/**
 * Rejects a relative import that does not name its `.ts` file: Node 24 runs TypeScript by stripping types and resolves
 * only the specifier as written, so `./task.js` and `./task` do not name the file. Covers static imports, re-exports,
 * dynamic `import()`, `require` and `jest.mock`.
 */
class RelativeImportTsExtensionRule {
  static RELATIVE = /^\.{1,2}\//;
  static TS_FILE = /\.ts$/;
  static CALLEES = new Set(['require']);
  static JEST_CALLS = new Set(['mock', 'requireActual', 'unmock', 'doMock']);

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      extension:
        'A relative import names its `.ts` file: write `{{fixed}}` instead of `{{specifier}}`.',
    },
  };

  /**
   * The specifier with `.js` replaced by `.ts`, or `.ts` added when it has no extension.
   * @param {string} specifier The relative specifier as written.
   * @returns {string} The specifier that names the `.ts` file.
   */
  static fixed(specifier) {
    return specifier.endsWith('.js')
      ? `${specifier.slice(0, -3)}.ts`
      : `${specifier}.ts`;
  }

  /**
   * Reports each relative specifier that does not end in `.ts`.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const check = (source) => {
      const specifier = source?.type === 'Literal' ? source.value : undefined;
      if (
        typeof specifier !== 'string' ||
        !RelativeImportTsExtensionRule.RELATIVE.test(specifier) ||
        RelativeImportTsExtensionRule.TS_FILE.test(specifier)
      ) {
        return;
      }
      context.report({
        node: source,
        messageId: 'extension',
        data: {
          specifier,
          fixed: RelativeImportTsExtensionRule.fixed(specifier),
        },
      });
    };
    const fromSource = (node) => check(node.source);
    return {
      ImportDeclaration: fromSource,
      ExportNamedDeclaration: fromSource,
      ExportAllDeclaration: fromSource,
      ImportExpression: fromSource,
      CallExpression(node) {
        const callee = node.callee;
        const required =
          callee.type === 'Identifier' &&
          RelativeImportTsExtensionRule.CALLEES.has(callee.name);
        const mocked =
          callee.type === 'MemberExpression' &&
          callee.object.type === 'Identifier' &&
          callee.object.name === 'jest' &&
          callee.property.type === 'Identifier' &&
          RelativeImportTsExtensionRule.JEST_CALLS.has(callee.property.name);
        if (required || mocked) check(node.arguments[0]);
      },
    };
  }
}

const baseline = GuardBaseline.load();

/** ESLint plugin with the guards of the backend. */
const guardsPlugin = {
  rules: {
    'no-jest-doubles': new NoJestDoublesRule(),
    'no-new-collaborator': new NoNewCollaboratorRule(baseline),
    'no-global-module': new NoGlobalModuleRule(baseline),
    'no-own-test-server': new NoOwnTestServerRule(),
    'no-module-in-index': new NoModuleInIndexRule(),
    'no-node-env-read': new NoNodeEnvReadRule(),
    'no-bare-interval': new NoBareIntervalRule(),
    'no-raw-query': new NoRawQueryRule(),
    'no-local-duration': new NoLocalDurationRule(),
    'no-shard-scope': new NoShardScopeRule(baseline),
    'relative-import-ts-extension': new RelativeImportTsExtensionRule(),
    'no-undefined-absence': new NoUndefinedAbsenceRule(baseline),
  },
};

export { GuardBaseline, guardsPlugin };
