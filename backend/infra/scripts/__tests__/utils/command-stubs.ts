import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ScriptRunner } from './script-runner.ts';

const STUB = `#!/usr/bin/env node
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs');
const { basename } = require('node:path');
const command = basename(process.argv[1]);
const args = process.argv.slice(2);
const line = [command, ...args].join(' ');
appendFileSync(process.env.PIPELINE_LOG, '> ' + line + '\\n');
const backend = args.find((arg) => arg.startsWith('-backend-config='));
const dataDir = process.env.TF_DATA_DIR;
const stateFile = process.env.STUB_STATE + (dataDir ? '.' + dataDir.replace(/\\W/g, '_') : '');
if (command === 'terraform' && backend !== undefined) writeFileSync(stateFile, backend);
let state = '';
try { state = readFileSync(stateFile, 'utf8'); } catch {}
const subject = args.join(' ') + (command === 'terraform' ? ' @' + state : '');
const rules = JSON.parse(readFileSync(process.env.STUB_RULES, 'utf8'));
const rule = rules.find((item) => item.command === command && new RegExp(item.match).test(subject));
const out = args.find((arg) => arg.startsWith('-out='));
if (out !== undefined) writeFileSync(out.slice('-out='.length), 'plan');
if (rule === undefined) process.exit(0);
if (rule.stdout !== undefined) process.stdout.write(rule.stdout);
process.exit(rule.exitCode ?? 0);
`;

/**
 * Runs a pipeline script with stubbed terraform, aws, crane, docker, pnpm, zip, sha256sum and gh: each call is logged
 * to the run's PIPELINE_LOG as "> <command> <args>", next to the "+ <command>" lines the script prints for the writes
 * DRY_RUN skips, and answers with the stdout and exit code of the first rule whose command and pattern match. A
 * terraform call with -out=<file> creates that file, and the pattern of a terraform rule also sees " @-backend-config=<file>"
 * of the last init in the same TF_DATA_DIR, as Terraform keeps one backend per data folder, so a rule can answer for
 * one state.
 */
export class CommandStubs {
  static COMMANDS = Object.freeze([
    'terraform',
    'aws',
    'crane',
    'docker',
    'pnpm',
    'zip',
    'sha256sum',
    'gh',
  ]);

  #dir = mkdtempSync(join(tmpdir(), 'pipeline-stubs-'));
  #rules: {
    command: string;
    match: string;
    stdout: string | undefined;
    exitCode: number;
  }[] = [];

  constructor() {
    const bin = join(this.#dir, 'bin');
    mkdirSync(bin);
    for (const command of CommandStubs.COMMANDS) {
      writeFileSync(join(bin, command), STUB);
      chmodSync(join(bin, command), 0o755);
    }
  }

  /** The folder the run may write to: plans, previews and artifacts. */
  get dir() {
    return this.#dir;
  }

  /**
   * Adds an answer. Earlier rules win.
   * @param command Stubbed command.
   * @param match Pattern over the joined arguments.
   * @param stdout What the call prints.
   * @param exitCode Exit code of the call.
   * @returns The stubs.
   */
  on(
    command: string,
    match: string,
    stdout: string | undefined = undefined,
    exitCode: number = 0,
  ): this {
    this.#rules.push({ command, match, stdout, exitCode });
    return this;
  }

  /**
   * Writes a file the run reads.
   * @param name Path under the run folder.
   * @param content Text, or an object written as JSON.
   * @returns The absolute path.
   */
  write(name: string, content: string | object): string {
    const path = join(this.#dir, name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(
      path,
      typeof content === 'string' ? content : JSON.stringify(content),
    );
    return path;
  }

  /**
   * Runs one script of backend/infra/scripts in DRY_RUN against the fixture Terraform tree.
   * @param script Script name.
   * @param args Its arguments.
   * @param env Extra variables.
   * @returns The result and the ordered log.
   */
  run(
    script: string,
    args: string[],
    env: Record<string, string | undefined> = {},
  ): {
    status: number | null;
    stdout: string;
    stderr: string;
    log: string[];
  } {
    const log = join(this.#dir, 'pipeline.log');
    const rules = join(this.#dir, 'rules.json');
    rmSync(log, { force: true });
    rmSync(join(this.#dir, 'stub-state'), { force: true });
    writeFileSync(log, '');
    writeFileSync(rules, JSON.stringify(this.#rules));
    const result = spawnSync(
      'bash',
      [join(ScriptRunner.scriptsDir, script), ...args],
      {
        encoding: 'utf8',
        env: {
          PATH: `${join(this.#dir, 'bin')}:${process.env.PATH}`,
          HOME: this.#dir,
          DRY_RUN: '1',
          PIPELINE_LOG: log,
          STUB_RULES: rules,
          STUB_STATE: join(this.#dir, 'stub-state'),
          TF_ROOT: ScriptRunner.fixtureTerraformRoot,
          GIT_SHA: 'abc1234',
          AWS_REGION: 'us-east-1',
          ...env,
        },
      },
    );
    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
      log: existsSync(log)
        ? readFileSync(log, 'utf8').split('\n').filter(Boolean)
        : [],
    };
  }

  /** Removes the run folder. */
  remove() {
    rmSync(this.#dir, { recursive: true, force: true });
  }
}
