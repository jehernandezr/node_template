import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { IconButtonTooltipRule } from '../icon-button-tooltip-rule.mjs';
import { RuleId } from '../rule-id.mjs';

describe('IconButtonTooltipRule', () => {
  const file = 'front/microfrontends/reports/lib/src/screens/a_screen.dart';

  it('applies to Dart libraries and not to tests', () => {
    const rule = new IconButtonTooltipRule();
    assert.equal(rule.appliesTo(file), true);
    assert.equal(
      rule.appliesTo('front/microfrontends/reports/test/a_test.dart'),
      false,
    );
  });

  it('flags an IconButton without a tooltip, also a named constructor', () => {
    const rule = new IconButtonTooltipRule();
    const text = [
      'final a = IconButton(',
      '  icon: const Icon(Icons.tune),',
      '  onPressed: () => go(Paths.preferences),',
      ');',
      'final b = IconButton.filled(icon: const Icon(Icons.add), onPressed: add);',
    ].join('\n');
    assert.deepEqual(
      rule.check(file, text).map((v) => [v.ruleId, v.line]),
      [
        [RuleId.ICON_BUTTON_TOOLTIP, 1],
        [RuleId.ICON_BUTTON_TOOLTIP, 5],
      ],
    );
  });

  it('accepts an IconButton with a tooltip after nested arguments', () => {
    const rule = new IconButtonTooltipRule();
    const text = [
      'IconButton(',
      '  icon: const Icon(Icons.download),',
      '  onPressed: canDownload ? () => download(context, controller) : null,',
      '  tooltip: l10n.download,',
      ')',
    ].join('\n');
    assert.deepEqual(rule.check(file, text), []);
  });
});
