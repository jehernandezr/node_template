import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const TERRAFORM = resolve(ScriptRunner.scriptsDir, '../terraform');
const NAME_PREFIX = '${var.name_prefix}-';
const SERVICE_OWNED = '${var.name_prefix}-${var.name}';

/** The IAM role names that the Terraform modules and stacks declare, resolved through the locals of their folder. */
class TerraformRoleNames {
  root: string;
  /**
   * @param root Folder of the Terraform code.
   */
  constructor(root: string) {
    this.root = root;
  }

  /**
   * Lists every `aws_iam_role` with its name, its locals expanded.
   * @returns One entry per role, the file relative to the root.
   */
  roles(): { file: string; name: string }[] {
    return ['modules', 'stacks'].flatMap((top) =>
      readdirSync(join(this.root, top), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .flatMap((entry) => this.#rolesOf(join(this.root, top, entry.name))),
    );
  }

  #rolesOf(folder: string): { file: string; name: string }[] {
    const texts = readdirSync(folder)
      .filter((file) => file.endsWith('.tf'))
      .map((file) => ({
        file: join(folder, file),
        text: readFileSync(join(folder, file), 'utf8'),
      }));
    const locals = new Map<string, string>(
      texts.flatMap(({ text }) =>
        [...text.matchAll(/^locals \{$/gm)].flatMap((start) =>
          [
            ...this.#block(text, start.index!).matchAll(
              /^ {2}([a-z_]+)\s*=\s*"([^"\n]*)"$/gm,
            ),
          ].map(([, key, value]): [string, string] => [key, value]),
        ),
      ),
    );
    return texts.flatMap(({ file, text }) =>
      [...text.matchAll(/^resource "aws_iam_role" "[a-z_]+" \{$/gm)].map(
        (start) => {
          const name = /^ {2}name\s*=\s*(.+)$/m.exec(
            this.#block(text, start.index!),
          );
          assert.notEqual(name, null, `a role in ${file} has no name`);
          return {
            file: relative(this.root, file),
            name: this.#expand(name![1].trim(), locals),
          };
        },
      ),
    );
  }

  #block(text: string, start: number): string {
    let depth = 0;
    let end = text.indexOf('{', start);
    do {
      if (text[end] === '{') depth += 1;
      if (text[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0 && end < text.length);
    return text.slice(start, end);
  }

  #expand(expression: string, locals: Map<string, string>): string {
    const reference = /^local\.([a-z_]+)$/.exec(expression);
    const text = reference ? `"${locals.get(reference[1])}"` : expression;
    const unquoted = text.replace(/^"(.*)"$/, '$1');
    return unquoted.replace(/\$\{local\.([a-z_]+)\}/g, (_, key: string) =>
      this.#expand(`"${locals.get(key)}"`, locals),
    );
  }
}

/** The service names that the platform stack refuses because a platform role starts with them. */
class ReservedServiceNames {
  /**
   * Reads the words of the reserved-name validation of the platform stack.
   * @param root Folder of the Terraform code.
   * @returns The reserved words, sorted.
   */
  static read(root: string): string[] {
    const text = readFileSync(
      join(root, 'stacks', 'platform', 'variables.tf'),
      'utf8',
    );
    const match = /regex\("\^\(([a-z|]+)\)\(-\|\$\)", service\)/.exec(text);
    assert.notEqual(match, null, 'the reserved-name validation is missing');
    return match![1].split('|').sort();
  }
}

describe('reserved service names', () => {
  const roles = new TerraformRoleNames(TERRAFORM).roles();

  it('finds the roles of the modules and stacks', () => {
    assert.ok(roles.length > 0);
    assert.ok(
      roles.every(({ name }) => name.startsWith(NAME_PREFIX)),
      JSON.stringify(roles),
    );
  });

  it('reserves the first word of every platform role name, and nothing else', () => {
    const words = [
      ...new Set(
        roles
          .filter(({ name }) => !name.startsWith(SERVICE_OWNED))
          .map(
            ({ name }) => /^[a-z0-9]+/.exec(name.slice(NAME_PREFIX.length))![0],
          ),
      ),
    ].sort();

    assert.deepEqual(ReservedServiceNames.read(TERRAFORM), words);
  });

  it('leaves only the component roles named after their service', () => {
    const owned = [
      ...new Set(
        roles
          .filter(({ name }) => name.startsWith(SERVICE_OWNED))
          .map(({ file }) => file.split('/').slice(0, 2).join('/')),
      ),
    ];

    assert.deepEqual(owned, ['modules/component-base']);
  });
});
