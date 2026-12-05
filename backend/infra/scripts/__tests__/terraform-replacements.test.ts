import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const TERRAFORM = resolve(ScriptRunner.scriptsDir, '../terraform');

/** One resource block of a Terraform file, read as text. */
class ResourceBlock {
  text: string;
  /**
   * @param file Path of the Terraform file.
   * @param type Resource type.
   * @param name Resource name.
   */
  constructor(file: string, type: string, name: string) {
    const text = readFileSync(file, 'utf8');
    const start = text.indexOf(`resource "${type}" "${name}" {`);
    assert.notEqual(start, -1, `${type}.${name} is not in ${file}`);
    let depth = 0;
    let end = text.indexOf('{', start);
    do {
      if (text[end] === '{') depth += 1;
      if (text[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0 && end < text.length);
    this.text = text.slice(start, end);
  }

  /**
   * Whether the block creates its replacement before it destroys the old object.
   * @returns True with `create_before_destroy = true` in its lifecycle.
   */
  createsBeforeDestroy(): boolean {
    return /lifecycle\s*\{[^}]*create_before_destroy\s*=\s*true/.test(
      this.text,
    );
  }
}

describe('Terraform replacements', () => {
  it('creates the new Lattice target group of the API before it destroys the one the listener rule still uses', () => {
    const block = new ResourceBlock(
      join(TERRAFORM, 'stacks', 'service', 'lattice.tf'),
      'aws_vpclattice_target_group',
      'internal_api',
    );

    assert.equal(block.createsBeforeDestroy(), true);
  });
});
