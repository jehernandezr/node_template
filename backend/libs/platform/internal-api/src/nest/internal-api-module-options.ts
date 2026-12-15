import type { Type } from '@nestjs/common';
import type { RpcDefinition } from '@contracts/platform';
import type { PurgeableStore } from '@platform/kernel';
import type { FinalOutcome } from '@platform/primitives';
import { IdempotencyStore } from '@platform/kernel';
import type { InternalRpcAuthenticator } from '../auth/internal-rpc-authenticator.ts';
import type { InternalRequestSigner } from '../signing/internal-request-signer.ts';
import type { FunctionInvoker } from '../transport/function-invoker.ts';
import type { HandlerUnitOfWork } from './handler-unit-of-work.enum.ts';
import type { InternalTransportKind } from './internal-transport-kind.enum.ts';

/** How other services are reached over HTTP and how calls are signed and verified. */
export interface InternalApiHttpOptions {
  /** Base URL per service name: the first segment of its RPCs' id. */
  readonly baseUrls: Readonly<Record<string, string>>;
  /**
   * HMAC secret shared between services. It comes from the validated configuration, never written in the code.
   * Required unless both `signer` and `authenticator` are given.
   */
  readonly secret?: string;
  /** Secret of the previous rotation: incoming calls signed with it are still accepted; nothing is signed with it. */
  readonly previousSecret?: string;
  /**
   * Signer of outgoing calls. Without a value, `HmacSigner` with `secret`. A service that chooses
   * `INTERNAL_API_SIGNER=sigv4` passes the `SigV4Signer` from `@platform/adapters-aws` here.
   */
  readonly signer?: InternalRequestSigner;
  /**
   * Verifier of incoming calls. Without a value, `HmacInternalRpcAuthenticator` with `secret` and `previousSecret`.
   * A service that chooses `INTERNAL_API_AUTH=iam` passes a `LatticeIdentityAuthenticator` here.
   */
  readonly authenticator?: InternalRpcAuthenticator;
  /** Validity window of a signature. Defaults to 60 000 ms. */
  readonly signatureWindowMs?: number;
}

/** How the services that run on functions are invoked directly instead of through their server. */
export interface InternalApiFunctionOptions {
  /** Function name per service name. A service listed here has no base URL in the `http` options. */
  readonly names: Readonly<Record<string, string>>;
  /** Invoker of the functions; `LambdaFunctionInvoker` from `@platform/adapters-aws` on AWS. */
  readonly invoker: FunctionInvoker;
}

/**
 * `InternalApiModule` options that can come from the configuration, so
 * `forRootAsync` builds them with a factory.
 */
export interface InternalApiModuleOptions {
  /** Calls this service publishes: each one must have a handler. */
  readonly rpcs: readonly RpcDefinition[];
  /** Calls of other services that this one calls. They are added to the client catalog. */
  readonly remoteRpcs?: readonly RpcDefinition[];
  /** Required with `InternalTransportKind.Http`, and for the controller to authenticate incoming calls. */
  readonly http?: InternalApiHttpOptions;
  /** With `InternalTransportKind.Http`, the callees that run on functions and are invoked directly. */
  readonly functions?: InternalApiFunctionOptions;
  /** Cap on the serialized input and output. Defaults to 256 KiB. */
  readonly maxPayloadBytes?: number;
  /** Margin of the idempotency lease over the RPC deadline. */
  readonly leaseMarginMs?: number;
  /** Minimum idempotency lease. */
  readonly minLeaseMs?: number;
  /** Cap of the default budget of an RPC. Defaults to 25 000 ms. */
  readonly maxCallBudgetMs?: number;
  /** How long a stored result is kept before the retention job deletes it. */
  readonly retentionMs?: number;
}

/**
 * Adapters of `InternalApiModule`. They are passed as a type, not as an instance,
 * and are fixed when composing the module: they go the same way in `forRoot` and in `forRootAsync`.
 */
export interface InternalApiModuleExtras {
  /** Required. `Http` to call other processes, `InProcess` for local mode. */
  readonly transport?: InternalTransportKind;
  /**
   * Required. Router idempotency store; in production, the one from
   * `adapters-postgres`, which writes in the same transaction as the handler.
   */
  readonly processedStore?: Type<IdempotencyStore<FinalOutcome<unknown>>>;
  /**
   * Store that the retention job purges. Without it, the job is not registered. It is usually
   * the same class as `processedStore`.
   */
  readonly purgeableStore?: Type<PurgeableStore>;
  /** Defaults to `HandlerUnitOfWork.Shared`. */
  readonly unitOfWork?: HandlerUnitOfWork;
  /** `false` to import the module in each module that uses it. Global by default. */
  readonly isGlobal?: boolean;
}

/**
 * The extras already validated by `InternalApiModule`: `transport` and `processedStore`
 * are no longer optional. It is what the providers receive.
 */
export type ResolvedInternalApiExtras = InternalApiModuleExtras &
  Required<Pick<InternalApiModuleExtras, 'transport' | 'processedStore'>>;
