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
    /\/adapters\/valkey\/src\/__tests__\/utils\/servers\/dedicated-valkey-host\.ts$/,
    /\/adapters\/valkey\/src\/__tests__\/utils\/servers\/valkey-cluster-test-server\.ts$/,
    /\/tenant-move\/src\/nest\/__tests__\/utils\/region-servers\.ts$/,
    /\/persistence\/src\/__tests__\/utils\/servers\/isolated-postgres-server\.ts$/,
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
 * Rejects `query` on a manager, runner or data source outside the migrations, the tests and `EntityQueries`: code
 * reaches the database through the TypeORM repository API, its query builder or `EntityQueries`, never through SQL
 * written by hand. The tenant-move copy engine, its logical replication and the shard move replication are the only
 * other places: they work on manifest tables without entities and on replication objects TypeORM has no API for.
 */
class NoHandWrittenSqlRule {
  static ALLOWED = [
    /\/migrations\//,
    /\.migration\.ts$/,
    /\/__tests__\//,
    /\.spec\.ts$/,
    /\/libs\/platform\/persistence\/src\/entity-queries\.ts$/,
    /\/libs\/platform\/tenant-move\/src\/transfer\/batch\/table-copier\.ts$/,
    /\/libs\/platform\/tenant-move\/src\/transfer\/logical\/logical-replication-transfer\.ts$/,
    /\/libs\/platform\/service\/src\/shards\/move\/shard-replication\.ts$/,
  ];

  /**
   * @param {GuardBaseline} baseline Files still allowed to break the rule.
   */
  constructor(baseline) {
    this.baseline = baseline;
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        sql: '`query` runs SQL written by hand: use the TypeORM repository API or its query builder. Only migrations write SQL.',
      },
    };
  }

  /**
   * Reports each `query` call as a member outside the migrations, the tests and the baseline.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      NoHandWrittenSqlRule.ALLOWED.some((pattern) => pattern.test(file)) ||
      this.baseline.allows('no-hand-written-sql', file)
    ) {
      return {};
    }
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type === 'MemberExpression' &&
          !callee.computed &&
          callee.property.name === 'query'
        ) {
          context.report({ node, messageId: 'sql' });
        }
      },
    };
  }
}

/**
 * Rejects a condition, ordering, grouping, join or selection written as SQL text (a string or template literal as the
 * first argument of `where`, `orderBy`, `select`...) and `Raw` outside the platform libraries, the migrations and the
 * tests. A service states its criteria with the find options of the entity (`In`, `LessThan`, `IsNull`...), the
 * operators of `@platform/persistence` (`TenantWriteFence.unfencedTenant`) and `EntityQueries`, so a renamed property
 * fails the typecheck instead of the query.
 */
class NoStringConditionRule {
  static METHODS = new Set([
    'where',
    'andWhere',
    'orWhere',
    'having',
    'andHaving',
    'orHaving',
    'orderBy',
    'addOrderBy',
    'groupBy',
    'addGroupBy',
    'select',
    'addSelect',
    'innerJoin',
    'leftJoin',
    'innerJoinAndSelect',
    'leftJoinAndSelect',
  ]);
  static TEXT = new Set(['Literal', 'TemplateLiteral']);
  static ALLOWED = [
    /\/libs\/platform\//,
    /\/migrations\//,
    /\.migration\.ts$/,
    /\/__tests__\//,
    /\.spec\.ts$/,
  ];

  meta = {
    type: 'problem',
    schema: [],
    messages: {
      text: '`{{method}}` takes SQL text: state it with the find options of the entity, the operators of `@platform/persistence` or `EntityQueries`.',
      raw: '`Raw` hides SQL text in a criteria: use a typed operator or one of `@platform/persistence`.',
    },
  };

  /**
   * Reports each query builder call whose first argument is text, and each `Raw` call, outside the allowed folders.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (NoStringConditionRule.ALLOWED.some((pattern) => pattern.test(file))) {
      return {};
    }
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type === 'Identifier' && callee.name === 'Raw') {
          context.report({ node, messageId: 'raw' });
          return;
        }
        const first = node.arguments[0];
        if (
          callee.type === 'MemberExpression' &&
          !callee.computed &&
          NoStringConditionRule.METHODS.has(callee.property.name) &&
          first !== undefined &&
          NoStringConditionRule.TEXT.has(first.type) &&
          (first.type === 'TemplateLiteral' || typeof first.value === 'string')
        ) {
          context.report({
            node,
            messageId: 'text',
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
 * A function typed to return `null` may not return an indexed element as is: without `noUncheckedIndexedAccess` a
 * missing element is typed as present and comes back as `undefined`, so it needs `?? null`.
 * Parameters, variables and type aliases are not checked, nor are tests.
 */
class NoUndefinedAbsenceRule {
  static TESTS = /(\/__tests__\/|\.spec\.ts$|\.d\.ts$)/;
  static PROPERTIES = new Set([
    'PropertyDefinition',
    'TSAbstractPropertyDefinition',
    'TSPropertySignature',
  ]);
  static FUNCTIONS = new Set([
    'FunctionDeclaration',
    'FunctionExpression',
    'ArrowFunctionExpression',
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
        index:
          'An indexed element may be missing and is then `undefined`: return it with `?? null`.',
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
    const indexed = (identifier) =>
      NoUndefinedAbsenceRule.isPatternBound(
        context.sourceCode.getScope(identifier),
        identifier.name,
      );
    const checkIndexed = (node, argument) => {
      if (
        NoUndefinedAbsenceRule.returnsNull(node) &&
        NoUndefinedAbsenceRule.isIndexed(argument, indexed)
      ) {
        context.report({ node: argument, messageId: 'index' });
      }
    };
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
        if (argument !== null && argument !== undefined) {
          checkIndexed(node, argument);
        }
      },
      ArrowFunctionExpression(node) {
        if (node.body.type !== 'BlockStatement') {
          checkIndexed(node.body, node.body);
        }
      },
    };
  }

  /**
   * Tells whether an expression hands back an indexed element as is: an element access or a name bound by an array
   * pattern, through `await`, `as`, `!` and the branches of a conditional.
   * @param {import('estree').Node} node Expression.
   * @param {(identifier: import('estree').Identifier) => boolean} indexed Whether a name is bound by an array pattern.
   * @returns {boolean} `true` if the value may be a missing element.
   */
  static isIndexed(node, indexed) {
    switch (node.type) {
      case 'AwaitExpression':
        return NoUndefinedAbsenceRule.isIndexed(node.argument, indexed);
      case 'TSAsExpression':
      case 'TSNonNullExpression':
        return NoUndefinedAbsenceRule.isIndexed(node.expression, indexed);
      case 'ConditionalExpression':
        return (
          NoUndefinedAbsenceRule.isIndexed(node.consequent, indexed) ||
          NoUndefinedAbsenceRule.isIndexed(node.alternate, indexed)
        );
      case 'MemberExpression':
        return node.computed;
      case 'Identifier':
        return indexed(node);
      default:
        return false;
    }
  }

  /**
   * Tells whether a name, resolved from a scope outwards, is declared by an array pattern outside a `for...of` head.
   * @param {import('eslint').Scope.Scope | null} scope Scope the name is read in.
   * @param {string} name Name.
   * @returns {boolean} `true` if the name holds an element taken by position.
   */
  static isPatternBound(scope, name) {
    for (let current = scope; current !== null; current = current.upper) {
      const variable = current.set.get(name);
      if (variable !== undefined) {
        return variable.defs.some(
          (def) =>
            def.type === 'Variable' &&
            def.node.id.type === 'ArrayPattern' &&
            def.parent?.parent?.type !== 'ForOfStatement',
        );
      }
    }
    return false;
  }

  /**
   * Tells whether a returned value leaves a function typed to return `null`: the function that returns it, or an
   * unannotated callback whose call that function returns.
   * @param {import('estree').Node} node Return statement or arrow body.
   * @returns {boolean} `true` if the value is returned where `null` marks absence.
   */
  static returnsNull(node) {
    let current = node.parent;
    while (current !== undefined && current !== null) {
      if (NoUndefinedAbsenceRule.FUNCTIONS.has(current.type)) {
        if (current.returnType) {
          return NoUndefinedAbsenceRule.hasNull(current.returnType);
        }
        const call = current.parent;
        const outer = call?.parent;
        if (
          call?.type !== 'CallExpression' ||
          !NoUndefinedAbsenceRule.isReturned(outer)
        ) {
          return false;
        }
        current = outer;
      }
      current = current.parent;
    }
    return false;
  }

  /**
   * Tells whether a node is what a function returns: a `return`, an `await` of one, or a concise arrow body.
   * @param {import('estree').Node | undefined} node Node above a call.
   * @returns {boolean} `true` if the call's result is returned.
   */
  static isReturned(node) {
    if (node?.type === 'AwaitExpression') {
      return NoUndefinedAbsenceRule.isReturned(node.parent);
    }
    return (
      node?.type === 'ReturnStatement' ||
      node?.type === 'ArrowFunctionExpression'
    );
  }

  /**
   * Tells whether a type annotation names `null`, directly or inside a type argument such as `Promise<T | null>`.
   * @param {import('estree').Node} node Type annotation.
   * @returns {boolean} `true` if `null` appears in it.
   */
  static hasNull(node) {
    if (node === null || typeof node !== 'object') {
      return false;
    }
    if (node.type === 'TSNullKeyword') {
      return true;
    }
    for (const key of ['typeAnnotation', 'types', 'typeArguments', 'params']) {
      const child = node[key];
      if (
        Array.isArray(child)
          ? child.some((c) => NoUndefinedAbsenceRule.hasNull(c))
          : NoUndefinedAbsenceRule.hasNull(child)
      ) {
        return true;
      }
    }
    return false;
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
 * Rejects shard scopes outside the platform libraries and the saga engine of the sagas service, which runs each saga
 * in the tenant it acts on: the entry sets the tenant once and the repository bases route by themselves, so a use
 * case never opens a shard. Tests are not checked.
 */
class NoShardScopeRule {
  static PLATFORM = /\/libs\/platform\/|\/apps\/sagas\/src\/modules\/sagas\//;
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
 * Rejects routing by hand outside the platform libraries: a service names a tenant, a user or a key and the
 * persistence layer picks the shard, so it never holds a ring, a router, the shard connections or a query runner of
 * its own. The Nest modules, which wire a database set, and the tests are not checked.
 */
class NoManualRoutingRule {
  static PLATFORM = /\/libs\/platform\//;
  static EXEMPT = [/\/__tests__\//, /\.spec\.ts$/, /\.module\.ts$/];
  static NAMES = new Set([
    'ConsistentHashRing',
    'ShardRouter',
    'ShardResolver',
    'ShardDataSources',
    'createQueryRunner',
  ]);

  constructor() {
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        routing:
          '`{{name}}` routes by hand: name the tenant, user or key and let `@platform/persistence` pick the shard (repository bases, `CatalogDataSource.read`/`write`, `KeyedDatabaseSet`).',
      },
    };
  }

  /**
   * Reports each identifier that names a routing piece, once per import.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      NoManualRoutingRule.PLATFORM.test(file) ||
      NoManualRoutingRule.EXEMPT.some((pattern) => pattern.test(file))
    ) {
      return {};
    }
    return {
      Identifier(node) {
        if (!NoManualRoutingRule.NAMES.has(node.name)) return;
        const parent = node.parent;
        if (
          parent?.type === 'ImportSpecifier' &&
          parent.local === node &&
          parent.imported !== node
        ) {
          return;
        }
        context.report({
          node,
          messageId: 'routing',
          data: { name: node.name },
        });
      },
    };
  }
}

/**
 * Rejects fixed and real test data in the tests: a UUIDv7 literal, a `Date` built from a literal, the real clock or
 * random source, and a double forced into a type with `as unknown as`. Ids come from `SequentialIdGenerator`, which is
 * the production `UuidV7IdGenerator` on a fixed clock, time from `FixedClock`, randomness from a seeded double and
 * records from builders; a double extends the port it stands in for. Other UUID shapes stay, since tests feed them to
 * validation on purpose. A server harness under `utils/servers/` and an end-to-end flow (`*.e2e.spec.ts`) may run on real
 * time, as the servers they drive do.
 * `FixedClock`, which holds the default instant, the kernel's own test-utils spec, the kernel specs of the real clock,
 * random source and ids, which test those very sources, and the contracts, which cannot import the kernel, are not
 * checked.
 */
class NoFixedTestDataRule {
  static TESTS = /\/__tests__\//;
  static EXEMPT = [
    /\/libs\/platform\/kernel\/src\/__tests__\/utils\/doubles\/fixed-clock\.ts$/,
    /\/libs\/platform\/kernel\/src\/__tests__\/test-utils\.spec\.ts$/,
    /\/libs\/platform\/kernel\/src\/(time|random|ids)\/__tests__\//,
    /\/libs\/contracts\//,
  ];
  static REAL_TIME = /\/utils\/servers\/|\.e2e\.spec\.ts$/;
  static REAL_SOURCES = new Set(['SystemClock', 'SystemRandomSource']);
  static UUID =
    /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

  /**
   * @param {GuardBaseline} baseline Files still allowed to break the rule.
   */
  constructor(baseline) {
    this.baseline = baseline;
    this.meta = {
      type: 'problem',
      schema: [],
      messages: {
        id: 'A fixed id in a test: take it from `SequentialIdGenerator` or from the builder that made the record.',
        date: 'A fixed date in a test: take it from `FixedClock`, moved with `advance` or `set`.',
        cast: 'A double forced into a type with `as unknown as`: extend the port or class it stands in for.',
        real: 'Real time, ids or randomness in a test: use `FixedClock`, `SequentialIdGenerator` or a seeded double.',
      },
    };
  }

  /**
   * Reports UUID literals, dates built from literals, real time, ids and randomness, and `as unknown as` casts.
   * @param {import('eslint').Rule.RuleContext} context Lint context.
   * @returns {import('eslint').Rule.RuleListener} The visitors.
   */
  create(context) {
    const file = context.filename.replaceAll('\\', '/');
    if (
      !NoFixedTestDataRule.TESTS.test(file) ||
      NoFixedTestDataRule.EXEMPT.some((pattern) => pattern.test(file)) ||
      this.baseline.allows('no-fixed-test-data', file)
    ) {
      return {};
    }
    const realTime = NoFixedTestDataRule.REAL_TIME.test(file);
    return {
      Literal(node) {
        if (
          typeof node.value === 'string' &&
          NoFixedTestDataRule.UUID.test(node.value)
        ) {
          context.report({ node, messageId: 'id' });
        }
      },
      TemplateElement(node) {
        if (NoFixedTestDataRule.UUID.test(node.value.raw)) {
          context.report({ node, messageId: 'id' });
        }
      },
      NewExpression(node) {
        if (node.callee.type !== 'Identifier') {
          return;
        }
        const [first] = node.arguments;
        if (node.callee.name === 'Date' && first === undefined) {
          if (!realTime) {
            context.report({ node, messageId: 'real' });
          }
        } else if (
          node.callee.name === 'Date' &&
          (first.type === 'Literal' || first.type === 'TemplateLiteral')
        ) {
          context.report({ node, messageId: 'date' });
        } else if (
          NoFixedTestDataRule.REAL_SOURCES.has(node.callee.name) &&
          !realTime
        ) {
          context.report({ node, messageId: 'real' });
        }
      },
      CallExpression(node) {
        const callee = node.callee;
        if (
          !realTime &&
          callee.type === 'MemberExpression' &&
          callee.object.type === 'Identifier' &&
          callee.property.type === 'Identifier' &&
          ((callee.object.name === 'Date' && callee.property.name === 'now') ||
            (callee.object.name === 'Math' &&
              callee.property.name === 'random'))
        ) {
          context.report({ node, messageId: 'real' });
        }
      },
      TSAsExpression(node) {
        if (
          node.expression.type === 'TSAsExpression' &&
          node.expression.typeAnnotation.type === 'TSUnknownKeyword'
        ) {
          context.report({ node, messageId: 'cast' });
        }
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
    'no-hand-written-sql': new NoHandWrittenSqlRule(baseline),
    'no-string-condition': new NoStringConditionRule(),
    'no-local-duration': new NoLocalDurationRule(),
    'no-shard-scope': new NoShardScopeRule(baseline),
    'no-manual-routing': new NoManualRoutingRule(),
    'no-fixed-test-data': new NoFixedTestDataRule(baseline),
    'relative-import-ts-extension': new RelativeImportTsExtensionRule(),
    'no-undefined-absence': new NoUndefinedAbsenceRule(baseline),
  },
};

export { GuardBaseline, guardsPlugin };
