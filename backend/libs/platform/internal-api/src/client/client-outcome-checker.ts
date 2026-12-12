import {
  RpcOutcome,
  RpcOutcomeKind,
  type RpcOutcome as Outcome,
} from '@platform/primitives';
import type { RpcDescriptor } from '../contract/rpc-descriptor.ts';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import type { PayloadLimit } from '../contract/payload-limit.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';

/** Checks the result a transport delivers against the RPC contract. */
export class ClientOutcomeChecker {
  constructor(private readonly payload: PayloadLimit) {}

  /**
   * - Success over the cap: `protocol-violation` `payload-too-large`; if the output does not
   *   match the schema: `protocol-violation` `invalid-output`; if it does, `RpcOutcome.success` with the parsed output.
   * - Business error outside `metadata.allowedErrorCodes()`: `protocol-violation` `undeclared-error` with that code; if allowed, unchanged.
   * - `protocol-violation`, `transient-failure` and `uncertain`: unchanged.
   * - Any other shape: `protocol-violation` `invalid-handler-result`.
   * @param descriptor Call descriptor.
   * @param outcome Outcome of the transport.
   * @returns The checked outcome.
   */
  settle(
    descriptor: RpcDescriptor,
    outcome: Outcome<unknown>,
  ): Outcome<unknown> {
    switch (outcome.kind) {
      case RpcOutcomeKind.Success:
        return this.settleSuccess(descriptor, outcome.value);
      case RpcOutcomeKind.BusinessError:
        return descriptor.metadata.allowedErrorCodes().has(outcome.code)
          ? outcome
          : RpcOutcome.protocolViolation(
              InternalApiReason.UndeclaredError,
              outcome.code,
            );
      case RpcOutcomeKind.ProtocolViolation:
      case RpcOutcomeKind.TransientFailure:
      case RpcOutcomeKind.Uncertain:
        return outcome;
      default:
        return RpcOutcome.protocolViolation(
          InternalApiReason.InvalidHandlerResult,
          InternalApiErrorCode.InvalidHandlerResult,
        );
    }
  }

  private settleSuccess(
    descriptor: RpcDescriptor,
    value: unknown,
  ): Outcome<unknown> {
    if (!this.payload.fits(value)) {
      return RpcOutcome.protocolViolation(
        InternalApiReason.PayloadTooLarge,
        InternalApiErrorCode.PayloadTooLarge,
      );
    }
    const parsed = descriptor.output.safeParse(value);
    if (!parsed.success) {
      return RpcOutcome.protocolViolation(
        InternalApiReason.InvalidOutput,
        InternalApiErrorCode.InvalidOutput,
      );
    }
    return RpcOutcome.success(parsed.data);
  }
}
