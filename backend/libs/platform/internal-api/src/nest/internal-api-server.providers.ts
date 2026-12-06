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
import { DenyAllInternalCallAuthenticator } from '../auth/deny-all-internal-call-authenticator.js';
import { HmacInternalCallAuthenticator } from '../auth/hmac-internal-call-authenticator.js';
import { InternalCallAuthenticator } from '../auth/internal-call-authenticator.js';
import { OperationResolver } from '../contract/operation-resolver.js';
import { PayloadLimit } from '../contract/payload-limit.js';
import { HandlerOutcomeChecker } from '../server/handler-outcome-checker.js';
import { ClaimKeeper } from '../server/claim-keeper.js';
import { CompensationTombstones } from '../server/compensation-tombstones.js';
import { IdempotencyGate } from '../server/idempotency-gate.js';
import { InternalRouter } from '../server/internal-router.js';
import { LatticeEntries } from '../server/lattice-entries.js';
import { OperationDispatcher } from '../server/operation-dispatcher.js';
import { ProcessedOperationRetentionJob } from '../server/processed-operation-retention-job.js';
import { ProcessedOperationStore } from '../server/processed-operation-store.js';
import { UnitOfWorkRunner } from '../server/unit-of-work-runner.js';
import { CallMetaReader } from '../transport/call-meta-reader.js';
import { HandlerUnitOfWork } from './handler-unit-of-work.enum.js';
import { InternalHandlerExplorer } from './internal-handler.explorer.js';
import { InternalApiError } from '../errors/internal-api-error.js';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.js';
import type {
  InternalApiHttpOptions,
  InternalApiModuleOptions,
  ResolvedInternalApiExtras,
} from './internal-api-module-options.js';
import { InternalApiOptionalDependency } from './internal-api-optional-dependency.js';
import { INTERNAL_API_OPTIONS } from './internal-api.module-definition.js';

/** Server-side providers: router, idempotency, unit of work, authentication and retention. */
export class InternalApiServerProviders {
  /**
   * Builds the providers of the internal server: router, idempotency gate and authenticator.
   * @param extras Store and signer adapters.
   * @returns The providers.
   */
  static build(extras: ResolvedInternalApiExtras): Provider[] {
    return [
      { provide: ProcessedOperationStore, useExisting: extras.processedStore },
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
          store: ProcessedOperationStore,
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
        inject: [
          ProcessedOperationStore,
          CallOutcomeFactory,
          INTERNAL_API_OPTIONS,
        ],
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
        provide: OperationDispatcher,
        useFactory: (
          payload: PayloadLimit,
          gate: IdempotencyGate,
          runner: UnitOfWorkRunner,
          clock: Clock,
          outcomes: CallOutcomeFactory,
          store: ProcessedOperationStore,
          logger: LoggerPort | undefined,
          context: RequestContextStore,
        ) =>
          new OperationDispatcher(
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
          ProcessedOperationStore,
          InternalApiOptionalDependency.LOGGER,
          RequestContextStore,
        ],
      },
      {
        provide: InternalRouter,
        useFactory: (
          resolver: OperationResolver,
          dispatcher: OperationDispatcher,
          tracing: Tracing,
          restorer: TraceContextRestorer,
        ) => new InternalRouter(resolver, dispatcher, tracing, restorer),
        inject: [
          OperationResolver,
          OperationDispatcher,
          Tracing,
          TraceContextRestorer,
        ],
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
        provide: ProcessedOperationRetentionJob,
        useFactory: (
          purgeable: PurgeableStore,
          clock: Clock,
          options: InternalApiModuleOptions,
        ) =>
          new ProcessedOperationRetentionJob(
            purgeable,
            clock,
            options.retentionMs,
          ),
        inject: [store, Clock, INTERNAL_API_OPTIONS],
      },
    ];
  }
}
