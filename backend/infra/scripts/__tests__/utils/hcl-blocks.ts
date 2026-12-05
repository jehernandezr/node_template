import { readFileSync } from 'node:fs';

/** The top-level blocks of a Terraform file, each with the arguments written at its own depth. */
export class HclBlocks {
  text: string;
  /**
   * @param text The text of a `.tf` file.
   */
  constructor(text: string) {
    this.text = text;
  }

  /**
   * Reads a Terraform file.
   * @param file Path of the `.tf` file.
   * @returns Its blocks.
   */
  static of(file: string): HclBlocks {
    return new HclBlocks(readFileSync(file, 'utf8'));
  }

  /**
   * The blocks that open with a header, such as `resource "aws_iam_role"`.
   * @param header The keyword and labels before the block name, as written.
   * @returns Each block with its name, its body and the
   *   names of the arguments it sets directly, not inside a nested block or expression.
   */
  blocks(
    header: string,
  ): { name: string; body: string; arguments: string[] }[] {
    const escaped = header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return [
      ...this.text.matchAll(
        new RegExp(`^${escaped} "([\\w-]+)" \\{\\n([\\s\\S]*?)^\\}`, 'gm'),
      ),
    ].map(([, name, body]) => ({
      name,
      body,
      arguments: HclBlocks.directArguments(body),
    }));
  }

  /**
   * The names of the arguments a block body sets at its own depth.
   * @param body The text between the braces of a block.
   * @returns Argument names, in order.
   */
  static directArguments(body: string): string[] {
    const names = [];
    let depth = 0;
    for (const line of body.split('\n')) {
      const argument = /^\s*([A-Za-z_][\w-]*)\s*=(?!=)/.exec(line);
      if (depth === 0 && argument) {
        names.push(argument[1]);
      }
      depth += HclBlocks.openings(line);
    }
    return names;
  }

  /**
   * How much one line deepens the nesting, outside strings and comments.
   * @param line One line of HCL.
   * @returns Opening brackets minus closing ones.
   */
  static openings(line: string): number {
    let delta = 0;
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (quoted) {
        if (char === '\\') {
          index += 1;
        } else if (char === '"') {
          quoted = false;
        }
        continue;
      }
      if (char === '"') {
        quoted = true;
      } else if (char === '#' || (char === '/' && line[index + 1] === '/')) {
        break;
      } else if ('{[('.includes(char)) {
        delta += 1;
      } else if ('}])'.includes(char)) {
        delta -= 1;
      }
    }
    return delta;
  }
}
