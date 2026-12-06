import { SecurityAlerts } from '../../ports/security-alerts.ts';
import type { SecurityAlert } from '../../domain/security-alert.ts';

/** In-memory security alerts. */
export class InMemorySecurityAlerts extends SecurityAlerts {
  readonly raised: SecurityAlert[] = [];

  override async raise(alert: SecurityAlert): Promise<void> {
    this.raised.push(alert);
  }
}
