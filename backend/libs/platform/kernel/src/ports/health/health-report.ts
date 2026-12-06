import type { HealthState } from './health-state.enum.ts';

export interface HealthReport {
  readonly state: HealthState;
  readonly detail?: string;
}
