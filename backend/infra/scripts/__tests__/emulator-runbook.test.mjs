import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SimulatedDeploy } from '../simulated-deploy.mjs';
import { ScriptRunner } from './utils/script-runner.mjs';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');
const TERRAFORM_VERSION = 'backend/infra/terraform/.terraform-version';
const runbook = readFileSync(join(ROOT, 'docs/runbooks/emulator.md'), 'utf8');
const adr = readFileSync(
  join(ROOT, 'docs/adr/0049-aws-emulator-stack-and-simulated-deploy.md'),
  'utf8',
);
const step = (number) =>
  runbook.slice(
    runbook.indexOf(`\n${number}. `, runbook.indexOf('## Simulated deploy')),
    runbook.indexOf(
      `\n${number + 1}. `,
      runbook.indexOf('## Simulated deploy'),
    ),
  );
const ec2 = runbook.slice(
  runbook.indexOf('### On a small EC2'),
  runbook.indexOf('\n## ', runbook.indexOf('### On a small EC2')),
);

describe('emulator runbook', () => {
  it('installs on the EC2 the Terraform release that .terraform-version pins, for the arm64 instance', () => {
    assert.ok(existsSync(join(ROOT, TERRAFORM_VERSION)));
    assert.match(ec2, /`t4g`/);
    assert.ok(
      ec2.includes(
        `v=$(cat ${TERRAFORM_VERSION}) && curl -fsSLo /tmp/terraform.zip https://releases.hashicorp.com/terraform/$v/terraform_\${v}_linux_arm64.zip`,
      ),
    );
    assert.ok(
      ec2.includes(
        'sudo unzip -o /tmp/terraform.zip terraform -d /usr/local/bin && terraform version',
      ),
    );
  });

  it('keeps the emulator CA and where NODE_EXTRA_CA_CERTS points in one clause of step 4', () => {
    assert.ok(
      step(4).includes(
        'with the emulator CA mounted where `NODE_EXTRA_CA_CERTS` points',
      ),
    );
  });

  it('records, in the runbook and in ADR 0049, the one worker container of a service without a Lambda consumer', () => {
    const workers = SimulatedDeploy.workerProcesses('identity', {
      fargate_environment: { value: {} },
      components: {
        value: {
          'worker-auth-state': { runtime: 'fargate', environment: {} },
          'worker-billing': { runtime: 'fargate', environment: {} },
        },
      },
    });

    assert.equal(workers.length, 1);
    assert.equal(workers[0].environment[SimulatedDeploy.QUEUE_URL], undefined);
    assert.match(
      step(4),
      /every other service runs one worker container that polls all its queues/,
    );
    assert.match(
      adr,
      /Every other service runs one worker container without `QUEUE_URL`/,
    );
    assert.match(adr, /So the deploy does not prove, for those services/);
  });
});
