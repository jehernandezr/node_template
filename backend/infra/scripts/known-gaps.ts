/**
 * Platform outputs that EnvironmentMocks can give a run although the environment's platform tfvars leave them out.
 */
export const PlatformPiece = Object.freeze({
  ses: 'ses',
});

/** The errors one environment run must show, the cycle that removes them and the platform pieces it lacks. */
export type KnownGap = { cycle: string; errors: string[]; missing: string[] };

/**
 * Environment runs that fail today on a contradiction a later cycle removes: the errors they must show and the
 * platform pieces whose absence causes them. Empty while every environment plans with its real values.
 */
export class KnownGaps {
  static #GAPS: Readonly<Record<string, KnownGap>> = Object.freeze({});

  /**
   * The gap of one environment run.
   * @param label Run label, environments/<env>/<stack dir>.
   * @returns The gap, or undefined when the run has none.
   */
  static of(label: string): KnownGap | undefined {
    return KnownGaps.#GAPS[label];
  }
}
