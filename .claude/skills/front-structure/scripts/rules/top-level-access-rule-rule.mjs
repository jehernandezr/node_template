import { FrontPaths } from '../front-paths.mjs';
import { PatternRule } from './pattern-rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Rejects a top-level `AccessRule` in a microfrontend: its rules are static members of one
 * `abstract final class <Name>Access`, so every microfrontend shares the same shape.
 */
export class TopLevelAccessRuleRule extends PatternRule {
  constructor() {
    super(
      RuleId.TOP_LEVEL_ACCESS_RULE,
      'access rules are static members of an abstract final class <Name>Access',
      /^(?:final|const)\s+AccessRule\b/m,
    );
  }

  /** @override */
  appliesTo(file) {
    return FrontPaths.isMicrofrontendLib(file);
  }
}
