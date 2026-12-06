import { ReportsQueue } from '@contracts/reports';
import { topologyFromContracts } from '@platform/messaging';
import { reportsService } from '../../../reports.service.ts';
import { ReportsDefaults } from '../reports-defaults.constants.ts';

describe('ReportsDefaults', () => {
  it('gives a run longer than the gap between two attempts of its command before failing it', () => {
    const runs = topologyFromContracts([
      reportsService.contract,
      ...(reportsService.peerContracts ?? []),
    ]).queueFor(ReportsQueue.Runs);
    const gapMs =
      (runs?.visibilityTimeoutSeconds ?? Infinity) * 1000 +
      (runs?.retryPolicy.maxMs ?? Infinity);

    expect(ReportsDefaults.runDeadlineMinutes * 60_000).toBeGreaterThan(gapMs);
  });
});
