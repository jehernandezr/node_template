import {
  RpcOutcome,
  RpcOutcomeKind,
  type RpcOutcome as Outcome,
} from '@platform/primitives';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';

/** Reads the `{ outcome }` body (`InternalResponse`) that the server of an internal RPC answers with. */
export class OutcomeBody {
  private static readonly KNOWN_KINDS: ReadonlySet<unknown> = new Set(
    Object.values(RpcOutcomeKind),
  );

  /**
   * Returns `body.outcome` when `body` is an object with an `outcome` whose `kind` is an `RpcOutcomeKind`; otherwise,
   * `protocol-violation` `invalid-response`. It never throws.
   * @param body Parsed body.
   * @returns The outcome.
   */
  static read(body: unknown): Outcome<unknown> {
    if (typeof body === 'object' && body !== null && 'outcome' in body) {
      const outcome: unknown = body.outcome;
      if (
        typeof outcome === 'object' &&
        outcome !== null &&
        'kind' in outcome &&
        OutcomeBody.KNOWN_KINDS.has(outcome.kind)
      ) {
        return outcome as Outcome<unknown>;
      }
    }
    return RpcOutcome.protocolViolation(InternalApiReason.InvalidResponse);
  }

  /**
   * Parses `text` as JSON and reads it with `read`. Text that is not JSON is `protocol-violation` `invalid-response`.
   * @param text Raw body.
   * @returns The outcome.
   */
  static parse(text: string): Outcome<unknown> {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return RpcOutcome.protocolViolation(InternalApiReason.InvalidResponse);
    }
    return OutcomeBody.read(body);
  }
}
