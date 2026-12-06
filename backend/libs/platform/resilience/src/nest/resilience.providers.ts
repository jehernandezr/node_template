import type { Provider } from '@nestjs/common';
import { Clock, RandomSource } from '@platform/kernel';
import { FailureClassifier } from '@platform/primitives';
import { ResilienceMetricsListener } from '../events/resilience-metrics-listener.ts';
import type { MetricsPort } from '@platform/observability';
import { ResilienceRegistry } from '../resilience-registry.ts';
import { ResilienceRegistryFactory } from '../resilience-registry-factory.ts';
import { RESILIENCE_METRICS, RESILIENCE_OPTIONS } from './resilience-tokens.ts';
import type {
  ResilienceModuleExtras,
  ResilienceModuleOptions,
} from './resilience-module-options.ts';

/** Providers of the resilience module. */
export class ResilienceProviders {
  /**
   * Builds the providers of the resilience registry with its adapters.
   * @param extras Metrics and logger adapters.
   * @returns The providers.
   */
  static build(extras: ResilienceModuleExtras): Provider[] {
    const providers: Provider[] = [
      { provide: FailureClassifier, useFactory: () => new FailureClassifier() },
      ResilienceRegistryFactory,
      {
        provide: ResilienceRegistry,
        useFactory: (
          options: ResilienceModuleOptions,
          clock: Clock,
          random: RandomSource,
          classifier: FailureClassifier,
          factory: ResilienceRegistryFactory,
        ) =>
          factory.create(options.policies ?? {}, { clock, random, classifier }),
        inject: [
          RESILIENCE_OPTIONS,
          Clock,
          RandomSource,
          FailureClassifier,
          ResilienceRegistryFactory,
        ],
      },
    ];
    if (extras.metrics) {
      providers.push(
        { provide: RESILIENCE_METRICS, useExisting: extras.metrics },
        {
          provide: ResilienceMetricsListener,
          useFactory: (registry: ResilienceRegistry, metrics: MetricsPort) => {
            const listener = new ResilienceMetricsListener(metrics);
            listener.attach(registry);
            return listener;
          },
          inject: [ResilienceRegistry, RESILIENCE_METRICS],
        },
      );
    }
    return providers;
  }
}
