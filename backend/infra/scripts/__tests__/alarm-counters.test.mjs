import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const BACKEND = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const ENUM = join(
  BACKEND,
  'libs/platform/observability/src/metrics/alarm-metric.enum.ts',
);
const STACK = join(BACKEND, 'infra/terraform/stacks/service');
const ENVIRONMENTS = ['dev', 'staging', 'prod'];

/**
 * The values of the `AlarmMetric` enum.
 * @returns {string[]} Every alarm counter a process can write.
 */
const alarmMetrics = () =>
  [
    ...readFileSync(ENUM, 'utf8')
      .split('export enum AlarmMetric {')[1]
      .split(/^\}/m)[0]
      .matchAll(/^\s+\w+ = '(\w+)',$/gm),
  ].map((match) => match[1]);

describe('alarm counters', () => {
  const alarms = readFileSync(join(STACK, 'alarms.tf'), 'utf8');
  const variables = readFileSync(join(STACK, 'variables.tf'), 'utf8');
  const catalog = [
    'SagasAwaitingIntervention',
    'HttpServerErrors',
    'ScheduledJobFailures',
  ];

  it('gives every counter a process writes an alarm in the service stack', () => {
    const metrics = alarmMetrics();

    assert.ok(metrics.length > catalog.length);
    for (const metric of catalog) {
      assert.match(alarms, new RegExp(`"${metric}"`), metric);
    }
    for (const metric of metrics.filter((name) => !catalog.includes(name))) {
      assert.match(alarms, new RegExp(`^    ${metric} = \\{$`, 'm'), metric);
      assert.match(variables, new RegExp(`"${metric}"`), metric);
    }
  });

  it('alarms in every service on a scheduled job that fails, whatever its alarms.counters say', () => {
    assert.match(
      alarms,
      /resource "aws_cloudwatch_metric_alarm" "scheduled_job_failures" \{\n(?:(?!^\}).*\n)*?\s+metric_name\s+= "ScheduledJobFailures"\n(?:(?!^\}).*\n)*?\s+dimensions\s+= local\.alarm_service_dimension\n/m,
    );
    assert.doesNotMatch(
      alarms
        .split(
          'resource "aws_cloudwatch_metric_alarm" "scheduled_job_failures"',
        )[1]
        .split(/^\}/m)[0],
      /for_each|count\s*=/,
    );
  });

  it('turns on the billing counters in every environment', () => {
    for (const environment of ENVIRONMENTS) {
      const values = readFileSync(
        join(
          BACKEND,
          'infra/terraform/environments',
          environment,
          'services/billing/terraform.tfvars',
        ),
        'utf8',
      );

      assert.match(
        values,
        /counters = \["UnexpectedPayments"\]/,
        `${environment} billing`,
      );
    }
  });
});
