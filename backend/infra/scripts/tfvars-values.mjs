import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * Reads the values of a tfvars file through Terraform itself, so HCL is parsed by the only parser that matters: each named variable is declared as `any` with a null default in an empty module, and `terraform console` evaluates them with the file as its -var-file. A name the file does not assign reads as null.
 */
export class TfvarsValues {
  static #VARIABLE_NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;

  #terraform;

  /**
   * @param {string} [terraform] Terraform executable: TERRAFORM_BIN, or terraform on the PATH.
   */
  constructor(terraform = process.env.TERRAFORM_BIN ?? 'terraform') {
    this.#terraform = terraform;
  }

  /**
   * Values of the named variables in a tfvars file, as JSON.
   * @param {string} file Path of the tfvars file.
   * @param {string[]} names Variables to read.
   * @returns {Record<string, unknown>} Each name with its value, or null when the file does not assign it.
   * @throws {Error} If a name is not a variable name or Terraform cannot read the file.
   */
  read(file, names) {
    const invalid = names.filter(
      (name) => !TfvarsValues.#VARIABLE_NAME.test(name),
    );
    if (invalid.length > 0) {
      throw new Error(`Not variable names: ${invalid.join(', ')}`);
    }
    const module = mkdtempSync(join(tmpdir(), 'tfvars-values-'));
    try {
      writeFileSync(
        join(module, 'variables.tf'),
        names
          .map(
            (name) =>
              `variable "${name}" {\n  type    = any\n  default = null\n}\n`,
          )
          .join('\n'),
      );
      const result = spawnSync(
        this.#terraform,
        [
          `-chdir=${module}`,
          'console',
          '-no-color',
          '-compact-warnings',
          `-var-file=${resolve(file)}`,
        ],
        {
          input: `base64encode(jsonencode({${names
            .map((name) => `"${name}" = var.${name}`)
            .join(', ')}}))\n`,
          encoding: 'utf8',
        },
      );
      if (result.error) throw result.error;
      const encoded = /^"([A-Za-z0-9+/=]*)"$/m.exec(result.stdout ?? '');
      if (result.status !== 0 || encoded === null) {
        throw new Error(
          `terraform console could not read ${file}: ${result.stderr}${result.stdout}`,
        );
      }
      return JSON.parse(Buffer.from(encoded[1], 'base64').toString('utf8'));
    } finally {
      rmSync(module, { recursive: true, force: true });
    }
  }
}
