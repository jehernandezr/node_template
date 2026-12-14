import type { CallHandler } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';
import {
  ConfigLoader,
  ConfigRegistry,
  RegistryAppConfig,
} from '@platform/config';
import { LogLevel } from '@platform/observability';
import {
  InMemoryMetrics,
  MeasurementType,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { lastValueFrom, of } from 'rxjs';
import { HttpMetric } from '../../http-metric.enum.ts';
import { ContractOutputInterceptor } from '../contract-output.interceptor.ts';
import { HttpRequestKey } from '../http-metadata-key.enum.ts';
import { BadOutputRoute, demoContract } from './utils/demo-contract.ts';

const BROKEN = { ok: 'yes' };

describe('ContractOutputInterceptor', () => {
  const context = new ExecutionContextHost([
    { [HttpRequestKey.Call]: { route: BadOutputRoute } },
  ]);
  const handler: CallHandler = { handle: () => of(BROKEN) };

  function interceptor(
    env: Record<string, string>,
    validateOutput?: boolean,
  ): {
    subject: ContractOutputInterceptor;
    logger: RecordingLogger;
    metrics: InMemoryMetrics;
  } {
    const logger = new RecordingLogger();
    const metrics = new InMemoryMetrics();
    const subject = new ContractOutputInterceptor(
      {
        contract: demoContract,
        ...(validateOutput === undefined ? {} : { validateOutput }),
      },
      new RegistryAppConfig(
        new ConfigLoader({ SERVICE_NAME: 'demo', ...env }),
        new ConfigRegistry(),
      ),
      logger,
      metrics,
    );
    return { subject, logger, metrics };
  }

  it.each(['local', 'dev', 'staging'])(
    'fails a response that breaks its contract under DEPLOY_ENVIRONMENT=%s, even with NODE_ENV=production',
    async (environment) => {
      const { subject, logger, metrics } = interceptor({
        NODE_ENV: 'production',
        DEPLOY_ENVIRONMENT: environment,
      });

      await expect(
        lastValueFrom(subject.intercept(context, handler)),
      ).rejects.toThrow('demo.bad-output.get does not match its contract');
      expect(logger.errors).toEqual([]);
      expect(metrics.measurements).toEqual([]);
    },
  );

  it('lets the response go out in prod, and logs and counts the violation', async () => {
    const { subject, logger, metrics } = interceptor({
      NODE_ENV: 'production',
      DEPLOY_ENVIRONMENT: 'prod',
    });

    await expect(
      lastValueFrom(subject.intercept(context, handler)),
    ).resolves.toEqual(BROKEN);
    expect(logger.errors).toEqual([
      {
        level: LogLevel.Error,
        message: 'response does not match its contract',
        fields: { route: 'demo.bad-output.get', problems: expect.any(String) },
      },
    ]);
    expect(metrics.measurements).toEqual([
      {
        type: MeasurementType.Counter,
        name: HttpMetric.ContractViolations,
        value: 1,
        attributes: { route: 'demo.bad-output.get' },
      },
    ]);
  });

  it('fails in prod when validateOutput is true', async () => {
    const { subject } = interceptor({ DEPLOY_ENVIRONMENT: 'prod' }, true);

    await expect(
      lastValueFrom(subject.intercept(context, handler)),
    ).rejects.toThrow('does not match its contract');
  });

  it('checks nothing when validateOutput is false', async () => {
    const { subject, logger, metrics } = interceptor(
      { DEPLOY_ENVIRONMENT: 'prod' },
      false,
    );

    await expect(
      lastValueFrom(subject.intercept(context, handler)),
    ).resolves.toEqual(BROKEN);
    expect(logger.errors).toEqual([]);
    expect(metrics.measurements).toEqual([]);
  });
});
