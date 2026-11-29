import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AndroidReleaseSigningRule } from '../android-release-signing-rule.mjs';
import { RuleId } from '../rule-id.mjs';

const SCRIPT = 'front/apps/mobile/android/app/build.gradle.kts';

describe('AndroidReleaseSigningRule', () => {
  const rule = new AndroidReleaseSigningRule();

  it('applies to the build script of an Android app module', () => {
    assert.equal(rule.appliesTo(SCRIPT), true);
    assert.equal(
      rule.appliesTo('front/apps/mobile/android/app/build.gradle'),
      true,
    );
    assert.equal(
      rule.appliesTo('front/apps/mobile/android/build.gradle.kts'),
      false,
    );
  });

  it('flags a release that falls back to the debug key', () => {
    const text = [
      'release {',
      '    signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")',
      '}',
    ].join('\n');
    const [violation, ...rest] = rule.check(SCRIPT, text);
    assert.equal(rest.length, 0);
    assert.equal(violation.ruleId, RuleId.ANDROID_RELEASE_SIGNING);
    assert.equal(violation.line, 2);
  });

  it('flags the Groovy and indexed forms of the debug key', () => {
    assert.equal(
      rule.check(SCRIPT, 'signingConfig signingConfigs.debug').length,
      1,
    );
    assert.equal(
      rule.check(SCRIPT, 'signingConfig = signingConfigs["debug"]').length,
      1,
    );
  });

  it('accepts a release signed only with the upload key, and a commented line', () => {
    const text = [
      'release {',
      '    signingConfig = signingConfigs.findByName("release")',
      '}',
      '// signingConfigs.getByName("debug")',
    ].join('\n');
    assert.deepEqual(rule.check(SCRIPT, text), []);
  });
});
