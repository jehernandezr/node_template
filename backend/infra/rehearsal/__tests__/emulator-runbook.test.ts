import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SimulatedDeploy,
  TfvarsOverride,
  type RuntimeSettings,
} from '../simulated-deploy.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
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
const DEV_SERVICES = 'backend/infra/terraform/environments/dev/services';
const runtimeSettings: RuntimeSettings = JSON.parse(
  readFileSync(join(ROOT, 'backend/infra/emulator/runtime.json'), 'utf8'),
);
const MIB: Record<string, number> = { m: 1, g: 1024 };
const keysOf = (text: string, name: string): string[] => {
  const assignment = [...text.matchAll(TfvarsOverride.ASSIGNMENT)].find(
    (match) => match[1] === name,
  );
  if (assignment === undefined) return [];
  const from = assignment.index! + assignment[0].length;
  const block = text.slice(from + 1, TfvarsOverride.valueEnd(text, from) - 1);
  let depth = 0;
  const keys: string[] = [];
  for (const line of block.split('\n')) {
    const key = /^\s*([A-Za-z0-9_-]+)\s*=/.exec(line);
    if (depth === 0 && key !== null) keys.push(key[1]);
    depth += (line.match(/[{[]/g) ?? []).length;
    depth -= (line.match(/[}\]]/g) ?? []).length;
  }
  return keys;
};
const baseTfvarsOf = (service: string): string => {
  const text = readFileSync(
    join(ROOT, DEV_SERVICES, service, 'base/terraform.tfvars'),
    'utf8',
  );
  const consumer = runtimeSettings.lambdaConsumer!;
  return service === consumer.service
    ? TfvarsOverride.apply(text, consumer.tfvars[`services/${service}/base`])
    : text;
};
const fargateWorkersOf = (service: string): string[] =>
  keysOf(baseTfvarsOf(service), 'workers');
const baseOutputsOf = (service: string) => ({
  fargate_environment: { value: {} },
  components: {
    value: Object.fromEntries([
      ...fargateWorkersOf(service).map((key) => [
        `${SimulatedDeploy.WORKER_COMPONENT_PREFIX}${key}`,
        { runtime: SimulatedDeploy.FARGATE, environment: {} },
      ]),
      ...keysOf(baseTfvarsOf(service), 'consumers').map((key) => [
        key,
        { runtime: SimulatedDeploy.LAMBDA, queue: key },
      ]),
    ]),
  },
});
const mebibytes = (limit: string): number =>
  Number(limit.slice(0, -1)) * MIB[limit.slice(-1)];
const step = (number: number): string =>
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

  it('sizes the service containers of the simulated deploy on the memory limits of the full profile and the EC2', () => {
    const dataPlane = [
      ...fullProfile.matchAll(/mem_limit: \$\{[A-Z_]+:-(\d+[mg])\}/g),
    ].reduce((total, [, limit]) => total + mebibytes(limit), 0);
    const runtime = mebibytes(SimulatedDeploy.RUNTIME_MEMORY);
    const host = (2 + 4) * MIB.g;
    const services = readdirSync(join(ROOT, DEV_SERVICES)).sort();
    const workers = services.map((service) =>
      SimulatedDeploy.workerProcesses(service, baseOutputsOf(service)),
    );
    const workerContainers = workers.flat().length;
    const serviceContainers = services.length + workerContainers + 1;
    const alone =
      services
        .map((service) => fargateWorkersOf(service).length)
        .reduce((total, count) => total + count, 0) - workerContainers;
    const split = serviceContainers + alone;

    assert.match(ec2, /2 GB of memory and 4 GB of swap/);
    assert.ok(dataPlane + serviceContainers * runtime <= host);
    assert.ok(dataPlane + split * runtime > host);
    assert.ok(
      adr.includes(
        `Running each component alone would add ${alone} containers of the 320 MiB runtime limit`,
      ),
    );
    assert.ok(
      adr.includes(
        `Its data plane containers add up to ${dataPlane} MiB and its ${serviceContainers} service containers (${services.length} APIs, ${workerContainers} workers and the Lattice probe) to ${serviceContainers * runtime} MiB, ${dataPlane + serviceContainers * runtime} MiB in all; ${alone} more bring it to ${dataPlane + split * runtime} MiB, ${dataPlane + split * runtime - host} MiB past memory and swap together.`,
      ),
    );
    assert.ok(
      fullProfile.includes(
        `# Its memory limits, with the ${serviceContainers} service containers of the simulated deploy (${services.length} APIs,\n# ${workerContainers} workers and the Lattice probe) at 320 MB each, add up to ${dataPlane + serviceContainers * runtime} MB,`,
      ),
    );
  });
});
