import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AndroidReleaseSigningRule } from '../android-release-signing-rule.mjs';
import { RuleId } from '../rule-id.mjs';

const SCRIPT = 'front/apps/mobile/android/app/build.gradle.kts';
const RELEASE_GUARD = [
  'gradle.taskGraph.whenReady {',
  '    val releaseTasks = listOf(":app:assembleRelease", ":app:bundleRelease")',
  '    if (keystoreProperties.isEmpty && releaseTasks.any { hasTask(it) }) {',
  '        throw GradleException("android/key.properties is missing")',
  '    }',
  '}',
];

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
      ...RELEASE_GUARD,
    ].join('\n');
    const [violation, ...rest] = rule.check(SCRIPT, text);
    assert.equal(rest.length, 0);
    assert.equal(violation.ruleId, RuleId.ANDROID_RELEASE_SIGNING);
    assert.equal(violation.line, 2);
  });

  it('flags the Groovy and indexed forms of the debug key', () => {
    const withGuard = (line) => [line, ...RELEASE_GUARD].join('\n');
    assert.equal(
      rule.check(SCRIPT, withGuard('signingConfig signingConfigs.debug'))
        .length,
      1,
    );
    assert.equal(
      rule.check(SCRIPT, withGuard('signingConfig = signingConfigs["debug"]'))
        .length,
      1,
    );
  });

  it('accepts a release signed only with the upload key, and a commented line', () => {
    const text = [
      'release {',
      '    signingConfig = signingConfigs.findByName("release")',
      '}',
      '// signingConfigs.getByName("debug")',
      ...RELEASE_GUARD,
    ].join('\n');
    assert.deepEqual(rule.check(SCRIPT, text), []);
  });

  it('flags a script that does not fail a release build without key.properties', () => {
    const text = [
      'release {',
      '    signingConfig = signingConfigs.findByName("release")',
      '}',
    ].join('\n');
    const [violation, ...rest] = rule.check(SCRIPT, text);
    assert.equal(rest.length, 0);
    assert.equal(violation.ruleId, RuleId.ANDROID_RELEASE_SIGNING);
    assert.equal(violation.line, null);
  });

  for (const [name, missing] of [
    ['the task graph hook', 'gradle.taskGraph.whenReady {'],
    ['bundleRelease', '":app:bundleRelease"'],
    ['the exception', 'throw GradleException'],
  ]) {
    it(`flags a release guard without ${name}`, () => {
      const text = RELEASE_GUARD.map((line) => line.replace(missing, '')).join(
        '\n',
      );
      assert.equal(rule.check(SCRIPT, text).length, 1);
    });
  }

  it('flags an empty task graph hook with the release check outside it', () => {
    const text = [
      'gradle.taskGraph.whenReady {',
      '}',
      'val releaseTasks = listOf(":app:assembleRelease", ":app:bundleRelease")',
      'if (keystoreProperties.isEmpty) {',
      '    throw GradleException("android/key.properties is missing")',
      '}',
    ].join('\n');
    assert.equal(rule.check(SCRIPT, text).length, 1);
  });

  it('reads the task graph hook to its closing brace, past nested blocks', () => {
    const text = [
      'gradle.taskGraph.whenReady {',
      '    if (keystoreProperties.isEmpty) {',
      '        println("checking")',
      '    }',
      '    val releaseTasks = listOf(":app:assembleRelease", ":app:bundleRelease")',
      '    if (releaseTasks.any { hasTask(it) }) {',
      '        throw GradleException("android/key.properties is missing")',
      '    }',
      '}',
    ].join('\n');
    assert.deepEqual(rule.check(SCRIPT, text), []);
  });

  it('flags a release guard that is commented out', () => {
    const text = RELEASE_GUARD.map((line) => `// ${line}`).join('\n');
    assert.equal(rule.check(SCRIPT, text).length, 1);
  });

  it('accepts the Groovy form of the release guard', () => {
    const text = RELEASE_GUARD.map((line) =>
      line.replace('throw GradleException', 'throw new GradleException'),
    ).join('\n');
    assert.deepEqual(rule.check(SCRIPT, text), []);
  });
});
