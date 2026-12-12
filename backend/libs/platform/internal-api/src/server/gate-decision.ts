import type { RpcOutcome } from '@platform/primitives';
import type { ClaimedRpc } from './claimed-rpc.ts';

/** What the router does after requesting the claim. */
export enum GateDecisionKind {
  /** The key belongs to this RPC: the handler runs. */
  Proceed = 'proceed',
  /** There is a response without running the handler: a stored result or a rejection. */
  Respond = 'respond',
}

export type GateDecision =
  | {
      readonly kind: GateDecisionKind.Proceed;
      readonly claimed: ClaimedRpc;
    }
  | {
      readonly kind: GateDecisionKind.Respond;
      readonly outcome: RpcOutcome<unknown>;
    };
