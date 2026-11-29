import { FrontPaths } from '../front-paths.mjs';
import { Rule } from './rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Rejects an Android app build script that signs a build with the debug key, which a release must never fall back
 * to: without the upload keystore the release build fails.
 */
export class AndroidReleaseSigningRule extends Rule {
  static DEBUG_SIGNING =
    /signingConfigs\s*(?:\.getByName\(\s*"debug"\s*\)|\.findByName\(\s*"debug"\s*\)|\[\s*"debug"\s*\]|\.debug\b)/;

  constructor() {
    super(
      RuleId.ANDROID_RELEASE_SIGNING,
      'the Android app build never signs with the debug key',
    );
  }

  /** @override */
  appliesTo(file) {
    return FrontPaths.isAndroidAppBuildScript(file);
  }

  /** @override */
  check(file, text) {
    const lines = text.split('\n');
    const violations = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim().startsWith('//')) continue;
      if (AndroidReleaseSigningRule.DEBUG_SIGNING.test(lines[i])) {
        violations.push(this.violation(file, i + 1));
      }
    }
    return violations;
  }
}
