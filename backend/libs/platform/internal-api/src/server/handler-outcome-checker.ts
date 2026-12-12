import { RpcOutcome, RpcOutcomeKind } from '@platform/primitives';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import type { PayloadLimit } from '../contract/payload-limit.ts';
import type { RpcRoute } from './rpc-route.ts';

/** Checks the result of a handler against the contract of its RPC. */
export class HandlerOutcomeChecker {
  /** Result types the protocol knows; any other value comes from a badly written handler. */
  private static readonly KNOWN_KINDS: ReadonlySet<unknown> = new Set(
    Object.values(RpcOutcomeKind),
  );

  constructor(private readonly payload: PayloadLimit) {}

  /**
   * Returns the result sent back to the caller:
   * - something that is not a known `RpcOutcome`: `protocol-violation` `invalid-handler-result`;
   * - a success whose output does not match the schema: `protocol-violation` `invalid-output`; if
   *   it matches, `RpcOutcome.success` with the parsed output, unless it exceeds the cap
   *   (`protocol-violation` `payload-too-large`);
   * - a business error outside `route.allowedCodes`: `protocol-violation`
   *   `undeclared-error` with that code;
   * - any other result, unchanged.
   * @param route Call route.
   * @param outcome Outcome of the handler.
   * @returns The checked outcome.
   */
  check(route: RpcRoute, outcome: RpcOutcome<unknown>): RpcOutcome<unknown> {
    if (
      typeof outcome !== 'object' ||
      outcome === null ||
      !HandlerOutcomeChecker.KNOWN_KINDS.has(outcome.kind)
    ) {
      return RpcOutcome.protocolViolation(
        InternalApiReason.InvalidHandlerResult,
        InternalApiErrorCode.InvalidHandlerResult,
      );
    }
    if (outcome.kind === RpcOutcomeKind.Success) {
      const parsed = route.descriptor.output.safeParse(outcome.value);
      if (!parsed.success) {
        return RpcOutcome.protocolViolation(
          InternalApiReason.InvalidOutput,
          InternalApiErrorCode.InvalidOutput,
        );
      }
      if (!this.payload.fits(parsed.data)) {
        return RpcOutcome.protocolViolation(
          InternalApiReason.PayloadTooLarge,
          InternalApiErrorCode.PayloadTooLarge,
        );
      }
      return RpcOutcome.success(parsed.data);
    }
    if (
      outcome.kind === RpcOutcomeKind.BusinessError &&
      !route.allowedCodes.has(outcome.code)
    ) {
      return RpcOutcome.protocolViolation(
        InternalApiReason.UndeclaredError,
        outcome.code,
      );
    }
    return outcome;
  }

  /**
   * Extracts the `RpcOutcome` from what a handler returned. A value that is not a
   * `HandlerResult` stays as it is and `check` rejects it as `invalid-handler-result`.
   * @param result Handler result.
   * @returns The outcome.
   */
  static outcomeOf(result: unknown): RpcOutcome<unknown> {
    if (typeof result === 'object' && result !== null) {
      return (result as { outcome: RpcOutcome<unknown> }).outcome;
    }
    return result as RpcOutcome<unknown>;
  }
}
