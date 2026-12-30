import { ErrorDescriptor } from '@platform/kernel';
import type { Clock, TransactionManager, UseCase } from '@platform/kernel';
import type { MetricsPort, Tracing } from '@platform/observability';

/** Options of `UseCaseRunner.run`. */
export interface UseCaseRunOptions {
  /** With `true`, the use case runs inside `TransactionManager.runInTransaction`. `false` by default. */
  readonly transaction?: boolean;
}

/** How the execution of a use case ended. */
export enum UseCaseOutcome {
  Success = 'success',
  Error = 'error',
}

/** Metrics that `UseCaseRunner` publishes. */
export enum ServiceMetric {
  /** Histogram of the duration of a use case, in milliseconds. */
  UseCaseDuration = 'service.use_case.duration',
  /** Counter of use cases that ended with an error. */
  UseCaseErrors = 'service.use_case.errors',
}

/** Attributes of the `UseCaseRunner` metrics; all of low cardinality. */
export enum ServiceMetricAttribute {
  /** Class name of the use case. */
  UseCase = 'use_case',
  /** A value of `UseCaseOutcome`. */
  Outcome = 'outcome',
  /** Error code, or its name if it has no code. */
  ErrorType = 'error_type',
}

/**
 * Runs use cases with a span, latency and error metrics and, if requested, inside
 * a transaction. Shared by HTTP, consumers and internal RPCs.
 */
export class UseCaseRunner {
  private static readonly SPAN_PREFIX = 'use-case';

  constructor(
    private readonly tracing: Tracing,
    private readonly metrics: MetricsPort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Runs a use case with its deadline and context, outside an HTTP request.
   * @param useCase Use case to run.
   * @param input Its input.
   * @param options Deadline and context.
   * @returns What the use case returns.
   */
  run<TInput, TOutput>(
    useCase: UseCase<TInput, TOutput>,
    input: TInput,
    options: UseCaseRunOptions = {},
  ): Promise<TOutput> {
    const name = useCase.constructor.name;
    return this.tracing.withSpan(
      `${UseCaseRunner.SPAN_PREFIX} ${name}`,
      async () => {
        const started = this.clock.now().getTime();
        let outcome = UseCaseOutcome.Error;
        try {
          const result =
            options.transaction === true
              ? await this.transactions.runInTransaction(() =>
                  useCase.execute(input),
                )
              : await useCase.execute(input);
          outcome = UseCaseOutcome.Success;
          return result;
        } catch (error) {
          const description = ErrorDescriptor.describe(error);
          this.metrics.increment(ServiceMetric.UseCaseErrors, {
            [ServiceMetricAttribute.UseCase]: name,
            [ServiceMetricAttribute.ErrorType]:
              description.code ?? description.name,
          });
          throw error;
        } finally {
          this.metrics.record(
            ServiceMetric.UseCaseDuration,
            this.clock.now().getTime() - started,
            {
              [ServiceMetricAttribute.UseCase]: name,
              [ServiceMetricAttribute.Outcome]: outcome,
            },
          );
        }
      },
    );
  }
}
