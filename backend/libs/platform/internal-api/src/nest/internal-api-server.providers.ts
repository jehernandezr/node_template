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
import { CallOutcomeFactory } from '@platform/primitives';
import { DenyAllInternalCallAuthenticator } from '../auth/deny-all-internal-call-authenticator.ts';
import { HmacInternalCallAuthenticator } from '../auth/hmac-internal-call-authenticator.ts';
import { InternalCallAuthenticator } from '../auth/internal-call-authenticator.ts';
import { CallResolver } from '../contract/call-resolver.ts';
import { PayloadLimit } from '../contract/payload-limit.ts';
import { HandlerOutcomeChecker } from '../server/handler-outcome-checker.ts';
import { ClaimKeeper } from '../server/claim-keeper.ts';
import { CompensationTombstones } from '../server/compensation-tombstones.ts';
import { IdempotencyGate } from '../server/idempotency-gate.ts';
import { InternalRouter } from '../server/internal-router.ts';
import { LatticeEntries } from '../server/lattice-entries.ts';
import { CallDispatcher } from '../server/call-dispatcher.ts';
import { ProcessedCallRetentionJob } from '../server/processed-call-retention-job.ts';
import { ProcessedCallStore } from '../server/processed-call-store.ts';
import { UnitOfWorkRunner } from '../server/unit-of-work-runner.ts';
import { CallMetaReader } from '../transport/call-meta-reader.ts';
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
      { provide: ProcessedCallStore, useExisting: extras.processedStore },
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
          store: ProcessedCallStore,
          outcomes: CallOutcomeFactory,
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
        inject: [ProcessedCallStore, CallOutcomeFactory, INTERNAL_API_OPTIONS],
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
          outcomes: CallOutcomeFactory,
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
          CallOutcomeFactory,
          InternalApiOptionalDependency.TRANSACTIONS,
        ],
      },
      {
        provide: CallDispatcher,
        useFactory: (
          payload: PayloadLimit,
          gate: IdempotencyGate,
          runner: UnitOfWorkRunner,
          clock: Clock,
          outcomes: CallOutcomeFactory,
          store: ProcessedCallStore,
          logger: LoggerPort | undefined,
          context: RequestContextStore,
        ) =>
          new CallDispatcher(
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
          CallOutcomeFactory,
          ProcessedCallStore,
          InternalApiOptionalDependency.LOGGER,
          RequestContextStore,
        ],
      },
      {
        provide: InternalRouter,
        useFactory: (
          resolver: CallResolver,
          dispatcher: CallDispatcher,
          tracing: Tracing,
          restorer: TraceContextRestorer,
        ) => new InternalRouter(resolver, dispatcher, tracing, restorer),
        inject: [CallResolver, CallDispatcher, Tracing, TraceContextRestorer],
      },
      InternalHandlerExplorer,
    ];
  }

  /** What the controller uses: without `http` options there is no credential to check, so it rejects every call. */
  private static edge(): Provider[] {
    return [
      { provide: CallMetaReader, useFactory: () => new CallMetaReader() },
      { provide: LatticeEntries, useFactory: () => new LatticeEntries() },
      {
        provide: InternalCallAuthenticator,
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
  ): InternalCallAuthenticator {
    if (http === undefined) {
      return new DenyAllInternalCallAuthenticator();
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
    return new HmacInternalCallAuthenticator(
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
        provide: ProcessedCallRetentionJob,
        useFactory: (
          purgeable: PurgeableStore,
          clock: Clock,
          options: InternalApiModuleOptions,
        ) =>
          new ProcessedCallRetentionJob(purgeable, clock, options.retentionMs),
        inject: [store, Clock, INTERNAL_API_OPTIONS],
      },
    ];
  }
}
