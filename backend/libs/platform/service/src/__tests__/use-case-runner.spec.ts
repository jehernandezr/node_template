import { FixedClock } from '@platform/kernel/test-utils';
import { Redactor, Tracing } from '@platform/observability';
import {
  InMemoryMetrics,
  MeasurementType,
} from '@platform/observability/test-utils';
import { InvalidServiceDefinitionError } from '../errors/invalid-service-definition.error.ts';
import { ServiceErrorCode } from '../errors/service-error-code.enum.ts';
import { ServiceMetric } from '../service-metric.enum.ts';
import { ServiceMetricAttribute } from '../service-metric-attribute.enum.ts';
import { UseCaseOutcome } from '../use-case-outcome.enum.ts';
import { UseCaseRunner } from '../use-case-runner.ts';
import { AdvancingUseCase } from './utils/samples/advancing-use-case.ts';
import { CountingTransactionManager } from './utils/doubles/counting-transaction-manager.ts';
import { EchoUseCase } from './utils/samples/echo-use-case.ts';
import { FailingUseCase } from './utils/samples/failing-use-case.ts';

describe('UseCaseRunner', () => {
  let metrics: InMemoryMetrics;
  let transactions: CountingTransactionManager;
  let clock: FixedClock;
  let runner: UseCaseRunner;

  beforeEach(() => {
    metrics = new InMemoryMetrics();
    transactions = new CountingTransactionManager();
    clock = new FixedClock();
    runner = new UseCaseRunner(
      new Tracing(new Redactor()),
      metrics,
      transactions,
      clock,
    );
  });

  describe('when the use case succeeds', () => {
    it('returns the output of the use case', async () => {
      await expect(runner.run(new EchoUseCase(), 'hello')).resolves.toBe(
        'hello',
      );
    });

    it('does not open a transaction by default', async () => {
      await runner.run(new EchoUseCase(), 'hello');

      expect(transactions.openedCount).toBe(0);
    });

    it('opens one transaction when the transaction option is true', async () => {
      await runner.run(new EchoUseCase(), 'hello', { transaction: true });

      expect(transactions.openedCount).toBe(1);
    });

    it('records the duration with the success outcome and the class name', async () => {
      await runner.run(new AdvancingUseCase(clock, 250), 'hello');

      expect(metrics.measurements).toContainEqual({
        type: MeasurementType.Histogram,
        name: ServiceMetric.UseCaseDuration,
        value: 250,
        attributes: {
          [ServiceMetricAttribute.UseCase]: 'AdvancingUseCase',
          [ServiceMetricAttribute.Outcome]: UseCaseOutcome.Success,
        },
      });
    });
  });

  describe('when the use case fails', () => {
    it.each<[string, Error, string]>([
      [
        'a platform error',
        new InvalidServiceDefinitionError('identity', 'reason'),
        ServiceErrorCode.InvalidDefinition,
      ],
      ['a plain error', new TypeError('boom'), 'TypeError'],
    ])(
      'rejects with the same error and counts it by type for %s',
      async (_label, error, errorType) => {
        await expect(
          runner.run(new FailingUseCase(error), 'hello'),
        ).rejects.toBe(error);

        expect(
          metrics.total(ServiceMetric.UseCaseErrors, {
            [ServiceMetricAttribute.UseCase]: 'FailingUseCase',
            [ServiceMetricAttribute.ErrorType]: errorType,
          }),
        ).toBe(1);
      },
    );

    it('records the duration with the error outcome', async () => {
      await expect(
        runner.run(new FailingUseCase(new TypeError('boom')), 'hello'),
      ).rejects.toThrow(TypeError);

      expect(metrics.measurements).toContainEqual(
        expect.objectContaining({
          name: ServiceMetric.UseCaseDuration,
          attributes: {
            [ServiceMetricAttribute.UseCase]: 'FailingUseCase',
            [ServiceMetricAttribute.Outcome]: UseCaseOutcome.Error,
          },
        }),
      );
    });
  });
});
