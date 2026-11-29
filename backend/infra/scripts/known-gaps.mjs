/**
 * Platform outputs that EnvironmentMocks can give a run although the environment's platform tfvars leave them out.
 */
export const PlatformPiece = Object.freeze({
  ses: 'ses',
  realtimeAlb: 'realtime_alb',
});

const ENVIRONMENTS = Object.freeze(['dev', 'staging', 'prod']);
const REALTIME_WITHOUT_CERTIFICATE =
  'realtime needs realtime_alb_certificate_arn in the platform stack.';
const SES_WITHOUT_DOMAIN = 'ses_send needs ses_domain in the platform stack.';

/**
 * Environment runs that fail today on a contradiction a later cycle removes: the errors they must show and the
 * platform pieces whose absence causes them.
 */
export class KnownGaps {
  static #GAPS = Object.freeze(
    Object.fromEntries(
      ENVIRONMENTS.flatMap((env) => [
        [
          `environments/${env}/services/notifications/base`,
          Object.freeze({
            cycle: 'F12-15',
            errors: [SES_WITHOUT_DOMAIN],
            missing: [PlatformPiece.ses],
          }),
        ],
        [
          `environments/${env}/services/notifications`,
          Object.freeze({
            cycle: 'F12-15',
            errors: [REALTIME_WITHOUT_CERTIFICATE],
            missing: [PlatformPiece.realtimeAlb],
          }),
        ],
      ]),
    ),
  );

  /**
   * The gap of one environment run.
   * @param {string} label Run label, environments/<env>/<stack dir>.
   * @returns {{ cycle: string, errors: string[], missing: string[] } | undefined} The gap, or undefined when the run has none.
   */
  static of(label) {
    return KnownGaps.#GAPS[label];
  }
}
