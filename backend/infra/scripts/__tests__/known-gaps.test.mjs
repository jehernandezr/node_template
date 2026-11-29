import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { KnownGaps, PlatformPiece } from '../known-gaps.mjs';

describe('KnownGaps', () => {
  it('names the errors and the missing platform piece of each notifications run', () => {
    for (const env of ['dev', 'staging', 'prod']) {
      const base = KnownGaps.of(
        `environments/${env}/services/notifications/base`,
      );
      const service = KnownGaps.of(
        `environments/${env}/services/notifications`,
      );

      assert.deepEqual(base.missing, [PlatformPiece.ses]);
      assert.deepEqual(service.missing, [PlatformPiece.realtimeAlb]);
      assert.equal(base.errors.length, 1);
      assert.equal(service.errors.length, 1);
    }
  });

  it('has no gap for any other run', () => {
    assert.equal(KnownGaps.of('environments/dev/services/billing'), undefined);
    assert.equal(KnownGaps.of('environments/dev/platform'), undefined);
  });
});
