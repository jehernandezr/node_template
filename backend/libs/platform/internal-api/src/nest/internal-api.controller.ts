import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CallOutcome,
  CallOutcomeKind,
  type CallOutcome as Outcome,
} from '@platform/primitives';
import type { InternalCaller } from '../auth/internal-caller.js';
import type { SignableRequest } from '../auth/signable-request.js';
import { InternalCallAuthenticator } from '../auth/internal-call-authenticator.js';
import { InternalApiError } from '../errors/internal-api-error.js';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.js';
import { InternalRouter } from '../server/internal-router.js';
import { LatticeEntries } from '../server/lattice-entries.js';
import type { CallMeta } from '../transport/call-meta.js';
import { CallMetaReader } from '../transport/call-meta-reader.js';
import { InternalHeader } from '../transport/internal-header.enum.js';
import { InternalApiRoute } from '../transport/internal-api-route.js';
import type { InternalRequest } from '../transport/internal-request.js';
import type { InternalResponse } from '../transport/internal-response.js';

/**
 * HTTP edge of service-to-service calls. It does not go through the user
 * authentication guards: the call is authenticated with the service signature, or with the caller identity of a
 * request that entered through VPC Lattice. That identity comes only from `LatticeEntries`, never from a header of the
 * request, so a call that did not enter through Lattice carries none.
 */
@Controller(InternalApiRoute.BASE)
export class InternalApiController {
  private static readonly METHOD = 'POST';

  constructor(
    private readonly router: InternalRouter,
    private readonly authenticator: InternalCallAuthenticator,
    private readonly metaReader: CallMetaReader,
    private readonly latticeEntries: LatticeEntries,
  ) {}

  /**
   * Handles an internal call over HTTP after authenticating its signature.
   * Always responds 200 with `{ outcome }`: the protocol carries the result in the body.
   * 1. Normalizes the headers with `metaReader.normalize` and replaces `x-amzn-lattice-identity` with the identity
   *    `latticeEntries` kept for the request, or removes it when the request did not enter through Lattice.
   * 2. Authenticates a `SignableRequest` with method `POST`, path `InternalApiRoute.pathOf(operationId)`,
   *    the received body and the normalized headers. An `InternalApiError` `Unauthenticated`
   *    goes out as `UnauthorizedException` (401), with no further detail.
   * 3. The body must be an object (`InternalRequest`); the input is `body.input`. Otherwise,
   *    `BadRequestException` (400). The same if `metaReader.read` throws `InvalidRequest`.
   * 4. Delivers `router.handle(operationId, input, meta)`, with the caller service the authenticator established in
   *    `meta`, and returns `{ outcome }` without the
   *    `cause` field of a `transient-failure` or an `uncertain`: it is an internal server error
   *    and does not leave the process.
   * @param operationId Operation id of the path.
   * @param body Operation input.
   * @param headers Call metadata and signature.
   * @param request The incoming request, the key of its Lattice entry.
   * @returns The outcome.
   */
  @Post(':operationId')
  @HttpCode(HttpStatus.OK)
  async handle(
    @Param('operationId') operationId: string,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Req() request: object,
  ): Promise<InternalResponse> {
    const normalized = {
      ...this.metaReader.normalize(headers),
      [InternalHeader.LatticeIdentity]: this.latticeEntries.identityOf(request),
    };
    const caller = await this.authenticate({
      method: InternalApiController.METHOD,
      path: InternalApiRoute.pathOf(operationId),
      body,
      headers: normalized,
    });
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new BadRequestException();
    }
    const meta = {
      ...this.readMeta(normalized),
      ...(caller.service === undefined
        ? {}
        : { callerService: caller.service }),
    };
    const input = (body as InternalRequest).input;
    const outcome = await this.router.handle(operationId, input, meta);
    return { outcome: InternalApiController.withoutCause(outcome) };
  }

  private async authenticate(
    request: SignableRequest,
  ): Promise<InternalCaller> {
    try {
      return await this.authenticator.authenticate(request);
    } catch (error) {
      if (
        error instanceof InternalApiError &&
        error.code === InternalApiErrorCode.Unauthenticated
      ) {
        throw new UnauthorizedException();
      }
      throw error;
    }
  }

  private readMeta(headers: Record<string, string | undefined>): CallMeta {
    try {
      return this.metaReader.read(headers);
    } catch (error) {
      if (
        error instanceof InternalApiError &&
        error.code === InternalApiErrorCode.InvalidRequest
      ) {
        throw new BadRequestException();
      }
      throw error;
    }
  }

  /** `cause` is an internal error and does not leave the process: the client receives only the reason. */
  private static withoutCause(outcome: Outcome<unknown>): Outcome<unknown> {
    switch (outcome.kind) {
      case CallOutcomeKind.TransientFailure:
        return CallOutcome.transientFailure(
          outcome.reason,
          outcome.retryAfterMs === undefined
            ? {}
            : { retryAfterMs: outcome.retryAfterMs },
        );
      case CallOutcomeKind.Uncertain:
        return CallOutcome.uncertain(outcome.reason);
      default:
        return outcome;
    }
  }
}
