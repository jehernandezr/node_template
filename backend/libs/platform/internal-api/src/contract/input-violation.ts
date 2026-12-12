import type { FieldError } from '@contracts/platform';
import { RpcOutcome, type BusinessErrorOutcome } from '@platform/primitives';
import { RpcMetadata } from './rpc-metadata.ts';

/**
 * Input that breaks the contract: business error
 * `PLATFORM.VALIDATION.INVALID_INPUT` with `details.fieldErrors`. The client
 * returns it before any network call and the router returns the same
 * result, so the caller handles the case in a single way. It is never stored.
 */
export interface InputViolationOutcome extends BusinessErrorOutcome {
  readonly details: { readonly fieldErrors: readonly FieldError[] };
}

/** Builds the result of an input that breaks the contract, the same on both sides of the RPC. */
export class InputViolation {
  /**
   * Builds the protocol violation outcome of an input that does not match the contract.
   * @param callId RPC id.
   * @param fieldErrors Field errors.
   * @returns The outcome.
   */
  static outcome(
    callId: string,
    fieldErrors: readonly FieldError[],
  ): InputViolationOutcome {
    return {
      ...RpcOutcome.businessError(RpcMetadata.INVALID_INPUT_CODE, {
        message: `Invalid input for "${callId}"`,
      }),
      details: { fieldErrors },
    };
  }
}
