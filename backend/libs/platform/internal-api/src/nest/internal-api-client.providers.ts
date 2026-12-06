import type { Provider } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import {
  RequestContextStore,
  TraceContextRestorer,
} from '@platform/observability';
import { CallOutcomeFactory, RetryAfterParser } from '@platform/primitives';
import { ResilienceRegistry } from '@platform/resilience';
import { HmacSigner } from '../signing/hmac-signer.ts';
import { InternalRequestSigner } from '../signing/internal-request-signer.ts';
import { CallErrorTranslator } from '../client/call-error-translator.ts';
import { ClientOutcomeChecker } from '../client/client-outcome-checker.ts';
import { InternalClient } from '../client/internal-client.ts';
import { CallPolicyResolver } from '../client/call-policy-resolver.ts';
import { ContractRegistry } from '../contract/contract-registry.ts';
import { CallResolver } from '../contract/call-resolver.ts';
import { PayloadLimit } from '../contract/payload-limit.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import { InternalRouter } from '../server/internal-router.ts';
import { HttpOutcomeReader } from '../transport/http-outcome-reader.ts';
import { HttpTransport } from '../transport/http-transport.ts';
import { InProcessTransport } from '../transport/in-process-transport.ts';
import { LocalFirstTransport } from '../transport/local-first-transport.ts';
import { ServiceBaseUrls } from '../transport/service-base-urls.ts';
import { Transport } from '../transport/transport.ts';
import type {
  InternalApiHttpOptions,
  InternalApiModuleOptions,
} from './internal-api-module-options.ts';
import { INTERNAL_API_OPTIONS } from './internal-api.module-definition.ts';
import { InternalTransportKind } from './internal-transport-kind.enum.ts';

/** Client-side providers: the `InternalClient` and the transport the service chose. */
export class InternalApiClientProviders {
  /**
   * Provides the `InternalClient` over the chosen transport, with the resilience policy of each call.
   * @param transport In-process or HTTP.
   * @returns The providers.
   */
  static build(transport: InternalTransportKind): Provider[] {
    return [
      ...InternalApiClientProviders.client(),
      ...(transport === InternalTransportKind.Http
        ? InternalApiClientProviders.http()
        : InternalApiClientProviders.inProcess()),
    ];
  }

  private static client(): Provider[] {
    return [
      {
        provide: CallPolicyResolver,
        useFactory: (resilience: ResilienceRegistry) =>
          new CallPolicyResolver(resilience),
        inject: [ResilienceRegistry],
      },
      {
        provide: CallErrorTranslator,
        useFactory: (outcomes: CallOutcomeFactory) =>
          new CallErrorTranslator(outcomes),
        inject: [CallOutcomeFactory],
      },
      {
        provide: ClientOutcomeChecker,
        useFactory: (payload: PayloadLimit) =>
          new ClientOutcomeChecker(payload),
        inject: [PayloadLimit],
      },
      {
        provide: InternalClient,
        useFactory: (
          transport: Transport,
          resilience: ResilienceRegistry,
          resolver: CallResolver,
          policies: CallPolicyResolver,
          translator: CallErrorTranslator,
          checker: ClientOutcomeChecker,
          restorer: TraceContextRestorer,
          clock: Clock,
          payload: PayloadLimit,
          registry: ContractRegistry,
          context: RequestContextStore,
        ) =>
          new InternalClient({
            transport,
            resilience,
            resolver,
            policies,
            translator,
            checker,
            restorer,
            context,
            clock: clock,
            payload,
            registry,
          }),
        inject: [
          Transport,
          ResilienceRegistry,
          CallResolver,
          CallPolicyResolver,
          CallErrorTranslator,
          ClientOutcomeChecker,
          TraceContextRestorer,
          Clock,
          PayloadLimit,
          ContractRegistry,
          RequestContextStore,
        ],
      },
    ];
  }

  private static inProcess(): Provider[] {
    return [
      InternalApiClientProviders.local(),
      { provide: Transport, useExisting: InProcessTransport },
    ];
  }

  private static local(): Provider {
    return {
      provide: InProcessTransport,
      useFactory: (router: InternalRouter) => new InProcessTransport(router),
      inject: [InternalRouter],
    };
  }

  /**
   * Own calls go through the process router and the rest over HTTP. Without the `http` options the
   * transport cannot sign or reach anyone: startup fails.
   */
  private static http(): Provider[] {
    return [
      {
        provide: InternalRequestSigner,
        useFactory: (options: InternalApiModuleOptions, clock: Clock) =>
          InternalApiClientProviders.signer(
            InternalApiClientProviders.httpOptions(options),
            clock,
          ),
        inject: [INTERNAL_API_OPTIONS, Clock],
      },
      {
        provide: HttpTransport,
        useFactory: (
          options: InternalApiModuleOptions,
          signer: InternalRequestSigner,
          clock: Clock,
        ) =>
          new HttpTransport(
            new ServiceBaseUrls(
              InternalApiClientProviders.httpOptions(options).baseUrls,
            ),
            signer,
            new HttpOutcomeReader(new RetryAfterParser(clock)),
            globalThis.fetch,
          ),
        inject: [INTERNAL_API_OPTIONS, InternalRequestSigner, Clock],
      },
      InternalApiClientProviders.local(),
      {
        provide: Transport,
        useFactory: (
          options: InternalApiModuleOptions,
          local: InProcessTransport,
          remote: HttpTransport,
        ) =>
          new LocalFirstTransport(
            new Set(options.calls.map((call) => call.id)),
            local,
            remote,
          ),
        inject: [INTERNAL_API_OPTIONS, InProcessTransport, HttpTransport],
      },
    ];
  }

  /** @throws InternalApiError `InvalidConfiguration` if the options have neither a signer nor the HMAC secret. */
  private static signer(
    http: InternalApiHttpOptions,
    clock: Clock,
  ): InternalRequestSigner {
    if (http.signer !== undefined) {
      return http.signer;
    }
    if (http.secret === undefined) {
      throw new InternalApiError(
        InternalApiErrorCode.InvalidConfiguration,
        'The http options need a signer or the HMAC secret',
      );
    }
    return new HmacSigner(http.secret, clock);
  }

  /** @throws InternalApiError `InvalidConfiguration` if the `http` options are missing. */
  private static httpOptions(
    options: InternalApiModuleOptions,
  ): InternalApiHttpOptions {
    if (options.http === undefined) {
      throw new InternalApiError(
        InternalApiErrorCode.InvalidConfiguration,
        'The http options are required for the HTTP transport',
      );
    }
    return options.http;
  }
}
