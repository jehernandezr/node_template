/** Where CI runs a guard: the job and the text of its command there. */
export class CiPlace {
  /**
   * @param {string} job Id of the job in `.github/workflows/ci.yml`.
   * @param {string} run Text the job's `run` holds, without the base it compares against.
   */
  constructor(job, run) {
    this.job = job;
    this.run = run;
  }
}

/** One command of the gate, the rule family it guards and where CI runs the same check. */
export class GateStep {
  /**
   * @param {string} name What the step guards.
   * @param {string} command Executable.
   * @param {string[]} args Its arguments.
   * @param {CiPlace} ci Where CI runs it.
   * @param {string} [cwd] Folder it runs in, relative to the repository root.
   */
  constructor(name, command, args, ci, cwd = '.') {
    this.name = name;
    this.command = command;
    this.args = args;
    this.ci = ci;
    this.cwd = cwd;
  }
}

/**
 * The guards of the repository, declared once: the gate runs these steps, the `tooling-test` target runs
 * `TOOL_TESTS`, and a test checks that CI runs each step in the job its `CiPlace` names.
 */
export class GuardList {
  static TOOL_TESTS = [
    '.claude/guards/__tests__/*.test.mjs',
    '.claude/impact/__tests__/*.test.mjs',
    '.claude/skills/backend-structure/scripts/*.test.mjs',
    '.claude/skills/front-structure/scripts/__tests__/*.test.mjs',
    '.claude/skills/front-structure/scripts/rules/__tests__/*.test.mjs',
  ];

  /**
   * @param {string} base Branch the change forked from, for the checks that compare against it.
   */
  constructor(base) {
    this.base = base;
  }

  /**
   * The steps, cheapest first.
   * @returns {GateStep[]} Every guard.
   */
  steps() {
    const nx = (name, args, ci) =>
      new GateStep(name, 'pnpm', ['nx', ...args], ci);
    const script = (name, path, ci) =>
      new GateStep(name, 'node', [path, '--all', '.'], ci);
    return [
      script(
        'backend structure',
        '.claude/skills/backend-structure/scripts/check-structure.mjs',
        new CiPlace(
          'analysis',
          'node .claude/skills/backend-structure/scripts/check-structure.mjs --all .',
        ),
      ),
      script(
        'front structure',
        '.claude/skills/front-structure/scripts/check-structure.mjs',
        new CiPlace(
          'analysis',
          'node .claude/skills/front-structure/scripts/check-structure.mjs --all .',
        ),
      ),
      script(
        'language',
        '.claude/guards/check-language.mjs',
        new CiPlace('guards', 'node .claude/guards/check-language.mjs --all .'),
      ),
      nx(
        'guard and rule tests',
        ['run', 'backend-tooling:tooling-test', '--skip-nx-cache'],
        new CiPlace(
          'guards',
          'pnpm nx run backend-tooling:tooling-test --skip-nx-cache',
        ),
      ),
      nx(
        'tooling lint',
        ['run', 'backend-tooling:lint', '--skip-nx-cache'],
        new CiPlace(
          'guards',
          'pnpm nx run backend-tooling:lint --skip-nx-cache',
        ),
      ),
      nx(
        'migration safety',
        ['run', 'migration-safety:check', '--skip-nx-cache'],
        new CiPlace(
          'guards',
          'pnpm nx run migration-safety:check --skip-nx-cache',
        ),
      ),
      nx(
        'contract export',
        ['run', 'contracts-export:check'],
        new CiPlace('contracts', 'pnpm nx run contracts-export:check'),
      ),
      nx(
        'contract compatibility',
        ['run', 'contracts-export:compat', `--base=${this.base}`],
        new CiPlace('contracts', 'pnpm nx run contracts-export:compat --base='),
      ),
      new GateStep(
        'generated Dart contracts',
        'dart',
        ['run', 'contracts_gen', '--check'],
        new CiPlace('contracts', 'dart run contracts_gen --check'),
        'front',
      ),
      nx(
        'lint of the affected projects',
        [
          'affected',
          '-t',
          'lint',
          `--base=${this.base}`,
          '--exclude=tag:lang:dart',
          '--parallel=1',
        ],
        new CiPlace('analysis', 'pnpm nx affected -t lint'),
      ),
      nx(
        'format',
        ['format:check', `--base=${this.base}`],
        new CiPlace('analysis', 'pnpm nx format:check'),
      ),
    ];
  }
}
