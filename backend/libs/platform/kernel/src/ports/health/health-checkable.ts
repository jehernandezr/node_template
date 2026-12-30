export enum HealthState {
  Up = 'up',
  Degraded = 'degraded',
  Down = 'down',
}

export interface HealthReport {
  readonly state: HealthState;
  readonly detail?: string;
}

/** Dependency whose state can be queried, such as a database or cache client. */
export abstract class HealthCheckable {
  /** Stable name of the dependency in health reports. */
  abstract readonly name: string;

  /**
   * Checks the dependency.
   * @param signal Abort signal of the check.
   * @returns Its health report.
   */
  abstract check(signal?: AbortSignal): Promise<HealthReport>;
}
