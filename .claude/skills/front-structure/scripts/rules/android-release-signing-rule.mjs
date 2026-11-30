import { FrontPaths } from '../front-paths.mjs';
import { Rule } from './rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Rejects an Android app build script that signs a build with the debug key, which a release must never fall back
 * to, and one that does not fail a release without the upload keystore: a `gradle.taskGraph.whenReady` block must
 * throw a `GradleException` naming `key.properties` when `assembleRelease` or `bundleRelease` is in the task graph.
 */
export class AndroidReleaseSigningRule extends Rule {
  static DEBUG_SIGNING =
    /signingConfigs\s*(?:\.getByName\(\s*"debug"\s*\)|\.findByName\(\s*"debug"\s*\)|\[\s*"debug"\s*\]|\.debug\b)/;
  static RELEASE_GUARD = [
    /\bgradle\.taskGraph\.whenReady\b/,
    /\bassembleRelease\b/,
    /\bbundleRelease\b/,
    /\bthrow\s+(?:new\s+)?GradleException\b/,
    /\bkey\.properties\b/,
  ];

  constructor() {
    super(
      RuleId.ANDROID_RELEASE_SIGNING,
      'the Android app build never signs with the debug key and fails a release build without key.properties',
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
    const code = lines
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
    if (
      !AndroidReleaseSigningRule.RELEASE_GUARD.every((part) => part.test(code))
    ) {
      violations.push(this.violation(file));
    }
    return violations;
  }
}
