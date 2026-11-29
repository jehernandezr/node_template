import { FrontPaths } from '../front-paths.mjs';
import { Rule } from './rule.mjs';
import { RuleId } from './rule-id.mjs';

/**
 * Requires the main manifest of an Android app, the one a release build merges, to declare the `INTERNET` permission
 * and to turn backups off with `android:allowBackup="false"`.
 */
export class AndroidManifestRule extends Rule {
  static INTERNET =
    /<uses-permission\s+android:name="android\.permission\.INTERNET"\s*\/>/;
  static NO_BACKUP = /\sandroid:allowBackup="false"/;

  constructor() {
    super(
      RuleId.ANDROID_MANIFEST,
      'the main Android manifest declares the INTERNET permission and android:allowBackup="false"',
    );
  }

  /** @override */
  appliesTo(file) {
    return FrontPaths.isMainAndroidManifest(file);
  }

  /** @override */
  check(file, text) {
    const content = text.replace(/<!--[\s\S]*?-->/g, '');
    return AndroidManifestRule.INTERNET.test(content) &&
      AndroidManifestRule.NO_BACKUP.test(content)
      ? []
      : [this.violation(file)];
  }
}
