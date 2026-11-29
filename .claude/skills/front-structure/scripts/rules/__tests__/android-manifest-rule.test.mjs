import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AndroidManifestRule } from '../android-manifest-rule.mjs';
import { RuleId } from '../rule-id.mjs';

const MAIN = 'front/apps/mobile/android/app/src/main/AndroidManifest.xml';
const INTERNET =
  '<uses-permission android:name="android.permission.INTERNET"/>';

function manifest(permission, application) {
  return [
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">',
    `    ${permission}`,
    `    <application ${application} android:label="app">`,
    '    </application>',
    '</manifest>',
  ].join('\n');
}

describe('AndroidManifestRule', () => {
  const rule = new AndroidManifestRule();

  it('applies to the main manifest of an app, not to the debug or profile ones', () => {
    assert.equal(rule.appliesTo(MAIN), true);
    assert.equal(
      rule.appliesTo(
        'front/apps/mobile/android/app/src/debug/AndroidManifest.xml',
      ),
      false,
    );
    assert.equal(
      rule.appliesTo(
        'front/apps/mobile/android/app/src/profile/AndroidManifest.xml',
      ),
      false,
    );
  });

  it('accepts a manifest with the INTERNET permission and backups off', () => {
    assert.deepEqual(
      rule.check(MAIN, manifest(INTERNET, 'android:allowBackup="false"')),
      [],
    );
  });

  it('flags a manifest without the INTERNET permission', () => {
    const [violation, ...rest] = rule.check(
      MAIN,
      manifest('', 'android:allowBackup="false"'),
    );
    assert.equal(rest.length, 0);
    assert.equal(violation.ruleId, RuleId.ANDROID_MANIFEST);
    assert.equal(violation.file, MAIN);
  });

  it('flags a manifest that leaves backups on or does not say', () => {
    assert.equal(
      rule.check(MAIN, manifest(INTERNET, 'android:allowBackup="true"')).length,
      1,
    );
    assert.equal(rule.check(MAIN, manifest(INTERNET, '')).length, 1);
  });

  it('does not count a permission that is commented out', () => {
    assert.equal(
      rule.check(
        MAIN,
        manifest(`<!-- ${INTERNET} -->`, 'android:allowBackup="false"'),
      ).length,
      1,
    );
  });
});
