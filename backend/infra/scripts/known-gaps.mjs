/**
 * Platform outputs that EnvironmentMocks can give a run although the environment's platform tfvars leave them out.
 */
export const PlatformPiece = Object.freeze({
  ses: 'ses',
});

/**
 * Environment runs that fail today on a contradiction a later cycle removes: the errors they must show and the
 * platform pieces whose absence causes them. Empty while every environment plans with its real values.
 */
export class KnownGaps {
  static #GAPS = Object.freeze({});

  /**
   * The gap of one environment run.
   * @param {string} label Run label, environments/<env>/<stack dir>.
   * @returns {{ cycle: string, errors: string[], missing: string[] } | undefined} The gap, or undefined when the run has none.
   */
  static of(label) {
    return KnownGaps.#GAPS[label];
  }
}
