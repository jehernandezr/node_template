import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ErrorCodeLiteralRule } from '../error-code-literal-rule.mjs';
import { RuleId } from '../rule-id.mjs';

describe('ErrorCodeLiteralRule', () => {
  const file = 'front/microfrontends/assistant/lib/src/shared/constants/a.dart';

  it('applies to Dart libraries and not to tests', () => {
    const rule = new ErrorCodeLiteralRule();
    assert.equal(rule.appliesTo(file), true);
    assert.equal(
      rule.appliesTo('front/microfrontends/assistant/test/a_test.dart'),
      false,
    );
  });

  it('flags an error code written as a string', () => {
    const rule = new ErrorCodeLiteralRule();
    const text = [
      'abstract final class A {',
      "  static const String quota = 'BILLING.QUOTA.EXCEEDED';",
      '  static const String other = "PLATFORM.SHARDING.TENANT_MIGRATING";',
      "  static const String short = 'STORAGE.TIMEOUT';",
      '}',
    ].join('\n');
    const violations = rule.check(file, text);
    assert.deepEqual(
      violations.map((v) => [v.ruleId, v.line]),
      [
        [RuleId.ERROR_CODE_LITERAL, 2],
        [RuleId.ERROR_CODE_LITERAL, 3],
        [RuleId.ERROR_CODE_LITERAL, 4],
      ],
    );
  });

  it('accepts the generated enum and strings that are not codes', () => {
    const rule = new ErrorCodeLiteralRule();
    const text = [
      'final code = BillingErrorCode.quotaExceeded.code;',
      "const path = '/v1/billing.plan';",
      "const label = 'Billing.Quota';",
      '/// Fails with `BILLING.QUOTA.EXCEEDED`.',
    ].join('\n');
    assert.deepEqual(rule.check(file, text), []);
  });
});
