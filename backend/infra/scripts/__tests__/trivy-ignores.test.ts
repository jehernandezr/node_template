import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const TERRAFORM = resolve(ScriptRunner.scriptsDir, '../terraform');

/** Every `trivy:ignore` of the Terraform tree, with its reason and the resource block it covers. */
class TrivyIgnores {
  static IGNORE = /^\s*#\s*trivy:ignore:(\S+)\s*$/;
  static COMMENT = /^\s*#/;
  static SKIPPED = ['.terraform', 'tests'];
  root: string;

  /**
   * @param root Folder searched for `.tf` files.
   */
  constructor(root: string) {
    this.root = root;
  }

  /**
   * The ignores of every `.tf` file under the root.
   * @returns One entry per ignore.
   */
  all(): { file: string; check: string; reason: string[]; block: string }[] {
    return this.files(this.root).flatMap((file) => this.inFile(file));
  }

  /**
   * The ignores of one file.
   * @param file Path of a `.tf` file.
   * @returns Its ignores.
   */
  inFile(
    file: string,
  ): { file: string; check: string; reason: string[]; block: string }[] {
    const lines = readFileSync(file, 'utf8').split('\n');
    return lines.flatMap((line, index) => {
      const match = TrivyIgnores.IGNORE.exec(line);
      if (match === null) return [];
      const reason = [];
      for (
        let above = index - 1;
        above >= 0 && TrivyIgnores.COMMENT.test(lines[above]);
        above -= 1
      ) {
        if (!TrivyIgnores.IGNORE.test(lines[above])) {
          reason.unshift(lines[above]);
        }
      }
      return [
        {
          file: relative(this.root, file),
          check: match[1],
          reason,
          block: this.blockAfter(lines, index),
        },
      ];
    });
  }

  /**
   * The text of the block that starts after an ignore and its sibling ignores.
   * @param lines Lines of the file.
   * @param index Line of the ignore.
   * @returns The block, up to its closing brace.
   */
  blockAfter(lines: string[], index: number): string {
    let start = index + 1;
    while (TrivyIgnores.COMMENT.test(lines[start])) start += 1;
    let depth = 0;
    const block = [];
    for (let at = start; at < lines.length; at += 1) {
      block.push(lines[at]);
      depth += (lines[at].match(/\{/g) ?? []).length;
      depth -= (lines[at].match(/\}/g) ?? []).length;
      if (depth === 0 && block.length > 0 && lines[at].includes('}')) break;
    }
    return block.join('\n');
  }

  /**
   * The `.tf` files under a folder, without provider caches and tests.
   * @param folder Folder searched.
   * @returns Paths, sorted.
   */
  files(folder: string): string[] {
    return readdirSync(folder)
      .sort()
      .flatMap((name) => {
        const path = join(folder, name);
        if (statSync(path).isDirectory()) {
          return TrivyIgnores.SKIPPED.includes(name) ? [] : this.files(path);
        }
        return name.endsWith('.tf') ? [path] : [];
      });
  }
}

describe('trivy:ignore in the Terraform', () => {
  const ignores = new TrivyIgnores(TERRAFORM).all();

  it('finds the ignores it checks', () => {
    assert.ok(ignores.length > 0);
  });

  it('gives every ignore its reason in a comment right above it', () => {
    assert.deepEqual(
      ignores
        .filter((ignore) => ignore.reason.length === 0)
        .map((ignore) => `${ignore.file} ${ignore.check}`),
      [],
    );
  });

  it('allows plain HTTP only on a listener that always serves HTTP and never redirects', () => {
    const http = ignores.filter((ignore) => ignore.check === 'AVD-AWS-0054');
    assert.ok(http.length > 0);
    for (const ignore of http) {
      assert.match(
        ignore.block,
        /^resource "aws_lb_listener"/,
        `${ignore.file}: AVD-AWS-0054 covers a listener`,
      );
      assert.match(
        ignore.block,
        /^\s*protocol\s*=\s*"HTTP"\s*$/m,
        `${ignore.file}: the ignored listener always serves HTTP`,
      );
      assert.doesNotMatch(
        ignore.block,
        /HTTPS|redirect|certificate_arn/,
        `${ignore.file}: an HTTPS or redirect listener is a resource of its own, outside the ignore`,
      );
    }
  });

  it('allows a public load balancer only through a module call that admits no address range', () => {
    const exposed = ignores.filter((ignore) => ignore.check === 'AVD-AWS-0053');
    assert.ok(exposed.length > 0);
    for (const ignore of exposed) {
      assert.match(
        ignore.block,
        /^resource "aws_lb"/,
        `${ignore.file}: AVD-AWS-0053 covers a load balancer`,
      );
    }
    const modules = new Set(
      exposed.map((ignore) => ignore.file.split('/').slice(0, 2).join('/')),
    );
    const calls = new TrivyIgnores(TERRAFORM)
      .files(join(TERRAFORM, 'stacks'))
      .flatMap((file) =>
        [
          ...readFileSync(file, 'utf8').matchAll(
            /^module "(\w+)" \{\n([\s\S]*?)^\}/gm,
          ),
        ]
          .filter(([, , body]) =>
            [...modules].some((module) =>
              new RegExp(`source\\s+=\\s+"\\.\\./\\.\\./${module}"`).test(body),
            ),
          )
          .map(([, name, body]) => ({
            name: `${relative(TERRAFORM, file)} ${name}`,
            body,
          })),
      );

    assert.ok(calls.length >= 2);
    assert.deepEqual(
      calls
        .filter(
          ({ body }) =>
            !/^\s+internal\s+=\s+true$/m.test(body) &&
            !(
              /^\s+ingress_cidr_blocks\s+=\s+\[\]$/m.test(body) &&
              /^\s+ingress_ipv6_cidr_blocks\s+=\s+\[\]$/m.test(body)
            ),
        )
        .map(({ name }) => name),
      [],
    );
  });
});
