import { FrontPaths } from '../front-paths.mjs';
import { PatternRule } from './pattern-rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Rejects an error code written as a string (`'BILLING.QUOTA.EXCEEDED'`, or a shorter dotted code such as
 * `'STORAGE.TIMEOUT'`) in library code: the generated `*ErrorCode` enums of `contracts` are the only source of the
 * codes.
 */
export class ErrorCodeLiteralRule extends PatternRule {
  constructor() {
    super(
      RuleId.ERROR_CODE_LITERAL,
      'error codes come from the generated *ErrorCode enums of contracts, not from a string',
      /(['"])[A-Z][A-Z0-9_]*(?:\.[A-Z][A-Z0-9_]*)+\1/,
    );
  }

  /** @override */
  appliesTo(file) {
    return FrontPaths.isDartLib(file);
  }
}
