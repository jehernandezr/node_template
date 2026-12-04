import { FrontPaths } from '../front-paths.mjs';
import { Rule } from './rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Rejects an `IconButton` without a `tooltip` in library code: an icon alone gives a screen reader nothing to read, and
 * the tooltip is also its semantic label (`front-accessibility`).
 */
export class IconButtonTooltipRule extends Rule {
  static CALL = /\bIconButton(?:\.\w+)?\(/g;

  constructor() {
    super(
      RuleId.ICON_BUTTON_TOOLTIP,
      'an IconButton names its action with a localized tooltip',
    );
  }

  /** @override */
  appliesTo(file) {
    return FrontPaths.isDartLib(file);
  }

  /** @override */
  check(file, text) {
    const violations = [];
    for (const match of text.matchAll(IconButtonTooltipRule.CALL)) {
      const start = match.index + match[0].length;
      const args = IconButtonTooltipRule.argumentsFrom(text, start);
      if (!/(^|[\s,(])tooltip\s*:/.test(args)) {
        const line = text.slice(0, match.index).split('\n').length;
        violations.push(this.violation(file, line));
      }
    }
    return violations;
  }

  /**
   * The text of a call's arguments, up to the parenthesis that closes it.
   * @param {string} text Dart source.
   * @param {number} start Index right after the opening parenthesis.
   * @returns {string} The arguments.
   */
  static argumentsFrom(text, start) {
    let depth = 1;
    for (let index = start; index < text.length; index += 1) {
      const char = text[index];
      if (char === '(') depth += 1;
      if (char === ')') depth -= 1;
      if (depth === 0) return text.slice(start, index);
    }
    return text.slice(start);
  }
}
