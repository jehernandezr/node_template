import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { KnownGaps } from '../known-gaps.mjs';

describe('KnownGaps', () => {
  it('has no gap left: every environment run plans with its real values', () => {
    for (const env of ['dev', 'staging', 'prod']) {
      for (const run of [
        'services/notifications/base',
        'services/notifications',
        'services/billing',
        'platform',
        'edge',
      ]) {
        assert.equal(KnownGaps.of(`environments/${env}/${run}`), undefined);
      }
    }
  });
});
