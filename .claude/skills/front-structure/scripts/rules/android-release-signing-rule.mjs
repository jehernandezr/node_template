import { FrontPaths } from '../front-paths.mjs';
import { Rule } from './rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Rejects an Android app build script that signs a build with the debug key, which a release must never fall back
 * to, and one that does not fail a release without the upload keystore: a `gradle.taskGraph.whenReady` block must
 * throw a `GradleException` naming `key.properties` when `assembleRelease` or `bundleRelease` is in the task graph,
 * all of it inside the body of that block, read to its matching closing brace.
 */
export class AndroidReleaseSigningRule extends Rule {
  static DEBUG_SIGNING =
    /signingConfigs\s*(?:\.getByName\(\s*"debug"\s*\)|\.findByName\(\s*"debug"\s*\)|\[\s*"debug"\s*\]|\.debug\b)/;
  static RELEASE_HOOK = /\bgradle\.taskGraph\.whenReady\s*\{/g;
  static RELEASE_GUARD = [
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
    const guarded = this.#hookBodies(code).some((body) =>
      AndroidReleaseSigningRule.RELEASE_GUARD.every((part) => part.test(body)),
    );
    if (!guarded) {
      violations.push(this.violation(file));
    }
    return violations;
  }

  /**
   * The bodies of the hooks of the task graph in a Gradle script, each up to its closing brace.
   * @param {string} code Script without its comment lines.
   * @returns {string[]} The bodies.
   */
  #hookBodies(code) {
    return [...code.matchAll(AndroidReleaseSigningRule.RELEASE_HOOK)].map(
      (match) => {
        const start = match.index + match[0].length;
        let depth = 1;
        let end = start;
        while (end < code.length && depth > 0) {
          if (code[end] === '{') depth++;
          if (code[end] === '}') depth--;
          end++;
        }
        return code.slice(start, end - 1);
      },
    );
  }
}
