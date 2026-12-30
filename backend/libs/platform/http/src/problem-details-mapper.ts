import {
  ErrorAudience,
  PlatformErrorCode,
  ProblemDetailsFactory,
  type ErrorCatalogEntry,
} from '@contracts/platform';
import { PlatformError } from '@platform/kernel';
import { HttpProblemError } from './http-problem.error.ts';
import { HttpHeader } from './http-header.enum.ts';
import type { ErrorCatalogRegistry } from './error-catalog-registry.ts';
import type { ProblemDetails } from '@contracts/platform';

/** Error response ready to be written: status, Problem Details body and headers. */
export interface ProblemResponse {
  readonly status: number;
  readonly body: ProblemDetails;
  readonly headers: Record<string, string>;
}

/**
 * Converts any request error into Problem Details. Only the catalog title comes out: never
 * the error's `message` or `detail`, and of its data only what the code declares public. Anything not in the catalog is `PLATFORM.INTERNAL.UNEXPECTED`.
 */
export class ProblemDetailsMapper {
  constructor(
    private readonly registry: ErrorCatalogRegistry,
    private readonly factory: ProblemDetailsFactory,
  ) {}

  /**
   * Turns an error into its Problem Details answer.
   * @param error Error of the request.
   * @param context Path and trace of the request.
   * @returns The status and body.
   */
  map(
    error: unknown,
    context: { readonly instance: string; readonly traceId?: string },
  ): ProblemResponse {
    const entry = this.entryOf(error);
    const errors =
      error instanceof HttpProblemError ? error.fieldErrors : undefined;
    const body = this.factory.create({
      entry,
      title: entry.description,
      instance: context.instance,
      traceId: context.traceId,
      errors,
      ...(PlatformError.is(error) && error.details !== undefined
        ? { details: error.details }
        : {}),
    });
    const headers: Record<string, string> = {
      [HttpHeader.ContentType]: 'application/problem+json',
    };
    const retryAfter = this.retryAfter(error, entry);
    if (retryAfter !== null) {
      headers[HttpHeader.RetryAfter] = String(retryAfter);
    }
    return { status: body.status, body, headers };
  }

  private entryOf(error: unknown): ErrorCatalogEntry {
    const unexpected = this.registry.get(PlatformErrorCode.InternalUnexpected);
    if (!PlatformError.is(error)) {
      return ProblemDetailsMapper.require(unexpected);
    }
    return (
      this.registry.get(error.code) ?? ProblemDetailsMapper.require(unexpected)
    );
  }

  /** Whole seconds ≥ 1, from whichever source has a value; only for public codes. */
  private retryAfter(error: unknown, entry: ErrorCatalogEntry): number | null {
    if (entry.audience !== ErrorAudience.Public) {
      return null;
    }
    const seconds = ProblemDetailsMapper.retryAfterSeconds(error);
    if (seconds === null) {
      return null;
    }
    return Math.max(1, Math.ceil(seconds));
  }

  private static retryAfterSeconds(error: unknown): number | null {
    if (
      error instanceof HttpProblemError &&
      error.retryAfterSeconds !== undefined
    ) {
      return error.retryAfterSeconds;
    }
    if (!PlatformError.is(error) || error.details === undefined) {
      return null;
    }
    const seconds = error.details['retryAfterSeconds'];
    if (typeof seconds === 'number') {
      return seconds;
    }
    const millis = error.details['retryAfterMs'];
    return typeof millis === 'number' ? millis / 1000 : null;
  }

  private static require(entry: ErrorCatalogEntry | null): ErrorCatalogEntry {
    if (entry === null) {
      throw new Error(
        'PLATFORM.INTERNAL.UNEXPECTED is missing from the catalog',
      );
    }
    return entry;
  }
}
