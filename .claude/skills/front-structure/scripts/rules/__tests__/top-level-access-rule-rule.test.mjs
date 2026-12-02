import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RuleId } from '../rule-id.mjs';
import { TopLevelAccessRuleRule } from '../top-level-access-rule-rule.mjs';

describe('TopLevelAccessRuleRule', () => {
  const file =
    'front/microfrontends/tasks/lib/src/shared/constants/tasks_access.dart';

  it('applies to microfrontend libraries only', () => {
    const rule = new TopLevelAccessRuleRule();
    assert.equal(rule.appliesTo(file), true);
    assert.equal(
      rule.appliesTo('front/packages/shell_core/lib/src/access_rule.dart'),
      false,
    );
    assert.equal(
      rule.appliesTo('front/microfrontends/tasks/test/a_test.dart'),
      false,
    );
  });

  it('flags an access rule declared at the top level', () => {
    const rule = new TopLevelAccessRuleRule();
    const text = [
      "import 'package:shell_core/shell_core.dart';",
      '',
      'final AccessRule tasksReadRule = AccessRule.permissions([]);',
    ].join('\n');
    const [violation, ...rest] = rule.check(file, text);
    assert.equal(rest.length, 0);
    assert.equal(violation.ruleId, RuleId.TOP_LEVEL_ACCESS_RULE);
    assert.equal(violation.line, 3);
  });

  it('accepts access rules grouped in an abstract final class', () => {
    const rule = new TopLevelAccessRuleRule();
    const text = [
      'abstract final class TasksAccess {',
      '  static final AccessRule read = AccessRule.permissions([]);',
      '}',
    ].join('\n');
    assert.deepEqual(rule.check(file, text), []);
  });
});
