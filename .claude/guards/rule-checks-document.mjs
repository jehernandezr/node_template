import { readFileSync } from 'node:fs';
import { RuleInventory } from './rule-inventory.mjs';

/** One row of `docs/quality/rule-checks.md`: a rule id, the rule and the check that enforces it, or `review only`. */
export class RuleCheck {
  /**
   * @param {string} id Rule id, such as `claude.code.3`.
   * @param {string} rule First words of the rule.
   * @param {string} check The check, or `review only`.
   */
  constructor(id, rule, check) {
    this.id = id.replace(/`/g, '');
    this.rule = rule;
    this.check = check;
  }

  /**
   * The first words of the rule, as the inventory keys it.
   * @returns {string} Lowercase words without Markdown.
   */
  get key() {
    return RuleInventory.keyOf(this.rule);
  }
}

/** Reads the rows of `docs/quality/rule-checks.md`: every table whose header is `Id | Rule | Check`. */
export class RuleChecksDocument {
  static HEADER = /^\|\s*Id\s*\|\s*Rule\s*\|\s*Check\s*\|$/;
  static REVIEW_ONLY = 'review only';
  static RETIRED = /^Retired ids:(.*)$/m;
  static CEILING = /^Review-only ceiling: (\d+)\.$/m;

  /**
   * @param {string} text Markdown of the document.
   */
  constructor(text) {
    this.text = text;
  }

  /**
   * Reads the document from disk.
   * @param {string} path Absolute path.
   * @returns {RuleChecksDocument} The document.
   */
  static read(path) {
    return new RuleChecksDocument(readFileSync(path, 'utf8'));
  }

  /**
   * The ids of removed rules, which no new rule may take: the backticked ids on the `Retired ids:` line.
   * @returns {string[]} The retired ids; none when the line is missing or says `none`.
   */
  retired() {
    const line = RuleChecksDocument.RETIRED.exec(this.text)?.[1] ?? '';
    return [...line.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  }

  /**
   * The recorded number of `review only` rows, which may only fall: the number on the `Review-only ceiling:` line.
   * @returns {number | undefined} The ceiling, or `undefined` when the line is missing.
   */
  ceiling() {
    const match = RuleChecksDocument.CEILING.exec(this.text);
    return match === null ? undefined : Number(match[1]);
  }

  /**
   * The ids of the rows no automatic check enforces.
   * @returns {string[]} The ids of the `review only` rows, in document order.
   */
  reviewOnly() {
    return this.rows()
      .filter((row) => row.check === RuleChecksDocument.REVIEW_ONLY)
      .map((row) => row.id);
  }

  /**
   * Every row of the rule tables.
   * @returns {RuleCheck[]} The rows, in document order.
   */
  rows() {
    const rows = [];
    let inTable = false;
    for (const line of this.text.split('\n')) {
      if (RuleChecksDocument.HEADER.test(line.trim())) {
        inTable = true;
        continue;
      }
      if (!line.startsWith('|')) {
        inTable = false;
        continue;
      }
      if (!inTable || /^\|\s*-/.test(line)) continue;
      const cells = line
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim());
      if (cells.length === 3) rows.push(new RuleCheck(...cells));
    }
    return rows;
  }
}

/**
 * Keeps the `review only` rows from growing: their number must equal the recorded ceiling, so a row that becomes
 * `review only` fails until it gets a check, and a row that gets one lowers the ceiling in the same change.
 */
export class ReviewOnlyRatchet {
  /**
   * @param {RuleChecksDocument} document The rule checks of the branch.
   */
  constructor(document) {
    this.document = document;
  }

  /**
   * What breaks the ratchet.
   * @returns {string[]} One message per problem; none when the count equals the ceiling.
   */
  problems() {
    const ceiling = this.document.ceiling();
    const count = this.document.reviewOnly().length;
    if (ceiling === undefined) {
      return ['the document has no "Review-only ceiling: <n>." line'];
    }
    if (count > ceiling) {
      return [
        `${count} rows are review only, above the ceiling of ${ceiling}: give the new row a check`,
      ];
    }
    if (count < ceiling) {
      return [`${count} rows are review only: lower the ceiling to ${count}`];
    }
    return [];
  }
}
