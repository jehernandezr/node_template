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
const fullProfile = readFileSync(
  join(ROOT, 'backend/infra/emulator/emulator.full.compose.yml'),
  'utf8',
);
const MIB = { m: 1, g: 1024 };
const mebibytes = (limit) => Number(limit.slice(0, -1)) * MIB[limit.slice(-1)];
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

  it('sizes the one worker container of most services on the memory limits of the full profile and the EC2', () => {
    const dataPlane = [
      ...fullProfile.matchAll(/mem_limit: \$\{[A-Z_]+:-(\d+[mg])\}/g),
    ].reduce((total, [, limit]) => total + mebibytes(limit), 0);
    const runtime = mebibytes(SimulatedDeploy.RUNTIME_MEMORY);
    const host = (2 + 4) * MIB.g;
    const serviceContainers = 10;
    const split = serviceContainers + 6;

    assert.match(ec2, /2 GB of memory and 4 GB of swap/);
    assert.ok(dataPlane + serviceContainers * runtime <= host);
    assert.ok(dataPlane + split * runtime > host);
    assert.ok(
      adr.includes(
        `Its data plane containers add up to ${dataPlane} MiB and the ten service containers to ${serviceContainers * runtime} MiB, ${dataPlane + serviceContainers * runtime} MiB in all; six more bring it to ${dataPlane + split * runtime} MiB, ${dataPlane + split * runtime - host} MiB past memory and swap together.`,
      ),
    );
  });
});
