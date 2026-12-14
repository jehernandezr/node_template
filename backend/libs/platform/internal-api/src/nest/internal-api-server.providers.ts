import type { Provider, Type } from '@nestjs/common';
import {
  Clock,
  type PurgeableStore,
  type TransactionManager,
} from '@platform/kernel';
import {
  LoggerPort,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { RpcOutcomeFactory } from '@platform/primitives';
import { DenyAllInternalRpcAuthenticator } from '../auth/deny-all-internal-rpc-authenticator.ts';
import { HmacInternalRpcAuthenticator } from '../auth/hmac-internal-rpc-authenticator.ts';
import { InternalRpcAuthenticator } from '../auth/internal-rpc-authenticator.ts';
import { RpcResolver } from '../contract/rpc-resolver.ts';
import { PayloadLimit } from '../contract/payload-limit.ts';
import { HandlerOutcomeChecker } from '../server/handler-outcome-checker.ts';
import { ClaimKeeper } from '../server/claim-keeper.ts';
import { DirectInvocationHandler } from '../server/direct-invocation-handler.ts';
import { CompensationTombstones } from '../server/compensation-tombstones.ts';
import { IdempotencyGate } from '../server/idempotency-gate.ts';
import { InternalRouter } from '../server/internal-router.ts';
import { LatticeEntries } from '../server/lattice-entries.ts';
import { RpcDispatcher } from '../server/rpc-dispatcher.ts';
import { ProcessedRpcRetentionJob } from '../server/processed-rpc-retention-job.ts';
import { ProcessedRpcStore } from '../server/processed-rpc-store.ts';
import { UnitOfWorkRunner } from '../server/unit-of-work-runner.ts';
import { RpcMetaReader } from '../transport/rpc-meta-reader.ts';
import { HandlerUnitOfWork } from './handler-unit-of-work.enum.ts';
import { InternalHandlerExplorer } from './internal-handler.explorer.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type {
  InternalApiHttpOptions,
  InternalApiModuleOptions,
  ResolvedInternalApiExtras,
} from './internal-api-module-options.ts';
import { InternalApiOptionalDependency } from './internal-api-optional-dependency.ts';
import { INTERNAL_API_OPTIONS } from './internal-api.module-definition.ts';

/** Server-side providers: router, idempotency, unit of work, authentication and retention. */
export class InternalApiServerProviders {
  /**
   * Builds the providers of the internal server: router, idempotency gate and authenticator.
   * @param extras Store and signer adapters.
   * @returns The providers.
   */
  static build(extras: ResolvedInternalApiExtras): Provider[] {
    return [
      { provide: ProcessedRpcStore, useExisting: extras.processedStore },
      ...InternalApiServerProviders.pipeline(
        extras.unitOfWork ?? HandlerUnitOfWork.Shared,
      ),
      ...InternalApiServerProviders.edge(),
      ...InternalApiServerProviders.retention(extras.purgeableStore),
    ];
  }

  private static pipeline(unitOfWork: HandlerUnitOfWork): Provider[] {
    return [
      {
        provide: IdempotencyGate,
        useFactory: (
          store: ProcessedRpcStore,
          outcomes: RpcOutcomeFactory,
          options: InternalApiModuleOptions,
        ) =>
          new IdempotencyGate(store, outcomes, {
            ...(options.leaseMarginMs !== undefined && {
              leaseMarginMs: options.leaseMarginMs,
            }),
            ...(options.minLeaseMs !== undefined && {
              minLeaseMs: options.minLeaseMs,
            }),
          }),
        inject: [ProcessedRpcStore, RpcOutcomeFactory, INTERNAL_API_OPTIONS],
      },
      {
        provide: HandlerOutcomeChecker,
        useFactory: (payload: PayloadLimit) =>
          new HandlerOutcomeChecker(payload),
        inject: [PayloadLimit],
      },
      {
        provide: UnitOfWorkRunner,
        useFactory: (
          gate: IdempotencyGate,
          checker: HandlerOutcomeChecker,
          outcomes: RpcOutcomeFactory,
          transactions?: TransactionManager,
        ) =>
          new UnitOfWorkRunner(
            gate,
            checker,
            outcomes,
            unitOfWork === HandlerUnitOfWork.Shared ? transactions : undefined,
          ),
        inject: [
          IdempotencyGate,
          HandlerOutcomeChecker,
          RpcOutcomeFactory,
          InternalApiOptionalDependency.TRANSACTIONS,
        ],
      },
      {
        provide: RpcDispatcher,
        useFactory: (
          payload: PayloadLimit,
          gate: IdempotencyGate,
          runner: UnitOfWorkRunner,
          clock: Clock,
          outcomes: RpcOutcomeFactory,
          store: ProcessedRpcStore,
          logger: LoggerPort | undefined,
          context: RequestContextStore,
        ) =>
          new RpcDispatcher(
            payload,
            gate,
            runner,
            clock,
            outcomes,
            new ClaimKeeper(store, clock, {}, logger),
            new CompensationTombstones(store),
            new TenantContext(context),
          ),
        inject: [
          PayloadLimit,
          IdempotencyGate,
          UnitOfWorkRunner,
          Clock,
          RpcOutcomeFactory,
          ProcessedRpcStore,
          InternalApiOptionalDependency.LOGGER,
          RequestContextStore,
        ],
      },
      {
        provide: InternalRouter,
        useFactory: (
          resolver: RpcResolver,
          dispatcher: RpcDispatcher,
          tracing: Tracing,
          restorer: TraceContextRestorer,
        ) => new InternalRouter(resolver, dispatcher, tracing, restorer),
        inject: [RpcResolver, RpcDispatcher, Tracing, TraceContextRestorer],
      },
      InternalHandlerExplorer,
    ];
  }

  /**
   * What the edges use: the controller and the handler of direct invocations. Without `http` options the controller
   * has no credential to check, so it rejects every RPC.
   */
  private static edge(): Provider[] {
    return [
      { provide: RpcMetaReader, useFactory: () => new RpcMetaReader() },
      { provide: LatticeEntries, useFactory: () => new LatticeEntries() },
      {
        provide: DirectInvocationHandler,
        useFactory: (router: InternalRouter, metaReader: RpcMetaReader) =>
          new DirectInvocationHandler(router, metaReader),
        inject: [InternalRouter, RpcMetaReader],
      },
      {
        provide: InternalRpcAuthenticator,
        useFactory: (
          options: InternalApiModuleOptions,
          clock: Clock,
          logger: LoggerPort | undefined,
        ) =>
          InternalApiServerProviders.authenticator(options.http, clock, logger),
        inject: [
          INTERNAL_API_OPTIONS,
          Clock,
          InternalApiOptionalDependency.LOGGER,
        ],
      },
    ];
  }

  /** @throws InternalApiError `InvalidConfiguration` if the `http` options have neither an authenticator nor a secret. */
  private static authenticator(
    http: InternalApiHttpOptions | undefined,
    clock: Clock,
    logger: LoggerPort | undefined,
  ): InternalRpcAuthenticator {
    if (http === undefined) {
      return new DenyAllInternalRpcAuthenticator();
    }
    if (http.authenticator !== undefined) {
      return http.authenticator;
    }
    if (http.secret === undefined) {
      throw new InternalApiError(
        InternalApiErrorCode.InvalidConfiguration,
        'The http options need an authenticator or the HMAC secret',
      );
    }
    return new HmacInternalRpcAuthenticator(
      [
        http.secret,
        ...(http.previousSecret === undefined ? [] : [http.previousSecret]),
      ],
      clock,
      http.signatureWindowMs,
      logger,
    );
  }

  private static retention(
    store: Type<PurgeableStore> | undefined,
  ): Provider[] {
    if (store === undefined) {
      return [];
    }
    return [
      {
        provide: ProcessedRpcRetentionJob,
        useFactory: (
          purgeable: PurgeableStore,
          clock: Clock,
          options: InternalApiModuleOptions,
        ) =>
          new ProcessedRpcRetentionJob(purgeable, clock, options.retentionMs),
        inject: [store, Clock, INTERNAL_API_OPTIONS],
      },
    ];
  }
}
