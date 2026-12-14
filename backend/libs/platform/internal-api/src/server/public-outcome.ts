import {
  RpcOutcome,
  RpcOutcomeKind,
  type RpcOutcome as Outcome,
} from '@platform/primitives';

/** The outcome as it leaves the serving process. */
export class PublicOutcome {
  /**
   * Returns `outcome` without the `cause` of a `transient-failure` or an `uncertain`: it is an internal error of the
   * server and does not leave the process, so the client receives only the reason.
   * @param outcome Outcome of the router.
   * @returns The outcome to send.
   */
  static of(outcome: Outcome<unknown>): Outcome<unknown> {
    switch (outcome.kind) {
      case RpcOutcomeKind.TransientFailure:
        return RpcOutcome.transientFailure(
          outcome.reason,
          outcome.retryAfterMs === undefined
            ? {}
            : { retryAfterMs: outcome.retryAfterMs },
        );
      case RpcOutcomeKind.Uncertain:
        return RpcOutcome.uncertain(outcome.reason);
      default:
        return outcome;
    }
  }
}
