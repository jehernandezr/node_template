import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LocalSmoke } from '../local-smoke.ts';
import { TfvarsValues } from '../../scripts/tfvars-values.ts';
import type {
  CommandOptions,
  CommandResult,
} from '../../scripts/command-runner.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));

/** Records every command and answers from a list of failing patterns; LocalStack reports its topology ready. */
class FakeCommands {
  failures: string[];
  calls: { line: string; options: CommandOptions }[];

  constructor(failures: string[] = []) {
    this.failures = failures;
    this.calls = [];
  }

  run(
    command: string,

    args: string[],

    options: CommandOptions = {},
  ): CommandResult {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    const failing = this.failures.some((pattern) => line.includes(pattern));
    return {
      status: failing ? 1 : 0,
      stdout: line.includes('_localstack/init/ready')
        ? '{"completed": true}'
        : '',
      stderr: failing ? 'boom' : '',
    };
  }

  lines() {
    return this.calls.map((call) => call.line);
  }

  index(fragment: string): number {
    return this.lines().findIndex((line) => line.includes(fragment));
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

const smokeWith = (
  commands: FakeCommands,
  env: Record<string, string> = {},
): LocalSmoke =>
  new LocalSmoke({
    root: ROOT,
    project: 'unit-smoke',
    services: ['billing', 'identity', 'tasks'],
    seeds: ['billing', 'identity'],
    runner: commands,
    sleeper: new InstantSleeper(),
    log: () => {},
    env: { PATH: process.env.PATH, ...env },
  });

describe('LocalSmoke', () => {
  it('builds, migrates, starts, and seeds and tests twice, then removes its project and images', () => {
    const commands = new FakeCommands();

    assert.equal(smokeWith(commands).run(), 0);

    const lines = commands.lines();
    const steps = [
      'build -f backend/infra/scripts/service.Dockerfile --platform linux/arm64 --build-arg SERVICE=identity -t unit-smoke/identity:smoke .',
      'up -d postgres valkey localstack mailpit',
      'exec -T mailpit wget -q -O /dev/null http://localhost:8025/readyz',
      'run --rm --no-deps -e MIGRATE_SHARD_INSTANCES={"identity_shard_0":"main","identity_shard_1":"main"} identity node migrate.mjs all',
      'up -d billing billing-worker identity identity-worker tasks tasks-worker gateway',
      'exec -T tasks node -e',
      '--profile seed run --rm --no-deps billing-seed',
      '--profile seed run --rm --no-deps identity-seed',
      'jest --config backend/e2e/deploy-smoke/jest.smoke.config.cjs --runInBand',
      '--profile seed down -v --remove-orphans',
      'rmi unit-smoke/tasks:smoke',
    ];
    const positions = steps.map((step) => commands.index(step));
    assert.ok(
      positions.every((position) => position >= 0),
      String(positions),
    );
    assert.deepEqual(
      [...positions].sort((a, b) => a - b),
      positions,
    );
    assert.equal(
      lines.filter((line) => line.includes('migrate.mjs all')).length,
      3,
    );
    assert.ok(!lines.some((line) => /\bshard_instances\b/i.test(line)));
    assert.equal(
      lines.filter((line) => line.includes('identity-seed')).length,
      2,
    );
    assert.equal(
      lines.filter((line) => line.includes('billing-seed')).length,
      2,
    );
    assert.ok(!lines.some((line) => line.includes('tasks-seed')));
    assert.equal(
      lines.filter((line) => line.includes('jest --config')).length,
      2,
    );
    assert.equal(
      lines.filter((line) => line.includes('identity node migrate.mjs all'))
        .length,
      1,
    );
  });

  it('runs compose for its own project with the absolute file', () => {
    const commands = new FakeCommands();

    smokeWith(commands).run();

    const compose = commands
      .lines()
      .find((line) => line.includes(' compose '))!;
    assert.ok(
      compose.startsWith(
        `docker compose -p unit-smoke -f ${join(ROOT, LocalSmoke.COMPOSE)} up `,
      ),
    );
  });

  it('gives compose secrets generated for this run and the suite the gateway, Mailpit and a test domain', () => {
    const commands = new FakeCommands();

    smokeWith(commands).run();

    const up = commands.calls.find((call) =>
      call.line.includes('up -d postgres'),
    )!;
    const suite = commands.calls.find((call) =>
      call.line.includes('jest --config'),
    )!;
    assert.equal(up.options.env!.SMOKE_IMAGE_PREFIX, 'unit-smoke');
    for (const name of [
      'SMOKE_DB_PASSWORD',
      ...Object.keys(LocalSmoke.SECRETS),
    ]) {
      assert.ok(up.options.env![name]!.length >= 40, name);
    }
    assert.ok(JSON.parse(up.options.env!.SMOKE_IDENTITY_SIGNING_KEYS!)[0].d);
    assert.equal(suite.options.inherit, true);
    assert.equal(suite.options.env!.SMOKE_BASE_URL, 'http://127.0.0.1:18480');
    assert.equal(suite.options.env!.SMOKE_MAILBOX, 'mailpit');
    assert.equal(
      suite.options.env!.SMOKE_MAILPIT_URL,
      'http://127.0.0.1:18425',
    );
    assert.equal(suite.options.env!.SMOKE_EMAIL_DOMAIN, 'smoke.local.test');
  });

  it('publishes the gateway and Mailpit on the ports the environment names', () => {
    const commands = new FakeCommands();

    smokeWith(commands, {
      SMOKE_GATEWAY_PORT: '1234',
      SMOKE_MAILPIT_PORT: '5678',
    }).run();

    const up = commands.calls.find((call) =>
      call.line.includes('up -d postgres'),
    )!;
    const suite = commands.calls.find((call) =>
      call.line.includes('jest --config'),
    )!;
    assert.equal(up.options.env!.SMOKE_GATEWAY_PORT, '1234');
    assert.equal(up.options.env!.SMOKE_MAILPIT_PORT, '5678');
    assert.equal(suite.options.env!.SMOKE_BASE_URL, 'http://127.0.0.1:1234');
    assert.equal(suite.options.env!.SMOKE_MAILPIT_URL, 'http://127.0.0.1:5678');
  });

  it('fails when the suite fails and still removes its project and images', () => {
    const commands = new FakeCommands(['jest --config']);

    assert.equal(smokeWith(commands).run(), 1);

    assert.ok(commands.index('down -v --remove-orphans') >= 0);
    assert.ok(commands.index('rmi unit-smoke/identity:smoke') >= 0);
    assert.equal(
      commands.lines().filter((line) => line.includes('identity-seed')).length,
      1,
    );
  });

  it('fails when a seed fails and runs no suite', () => {
    const commands = new FakeCommands(['billing-seed']);

    assert.equal(smokeWith(commands).run(), 1);

    assert.equal(commands.index('jest --config'), -1);
    assert.ok(commands.index('down -v --remove-orphans') >= 0);
  });

  it('reports the logs of a service that never gets ready', () => {
    const commands = new FakeCommands(['exec -T tasks node']);
    const lines: string[] = [];
    const smoke = new LocalSmoke({
      root: ROOT,
      project: 'unit-smoke',
      services: ['tasks'],
      seeds: [],
      runner: commands,
      sleeper: new InstantSleeper(),
      log: (line) => lines.push(line),
      env: {},
    });

    assert.equal(smoke.run(), 1);

    assert.ok(commands.index('logs --tail 60 tasks') >= 0);
    assert.match(
      lines.at(-1)!,
      /tasks \/health\/ready was not ready after 90 attempts/,
    );
    assert.equal(commands.index('identity-seed'), -1);
  });
});

/** The regex locations of the smoke gateway, in the order nginx tries them, with the service each one proxies to. */
class GatewayRoutes {
  routes: { pattern: RegExp; service: string }[];

  constructor(text: string) {
    this.routes = [
      ...text.matchAll(
        /location ~ (\S+) \{\s*proxy_pass http:\/\/([a-z-]+):\d+;/g,
      ),
    ].map(([, pattern, service]) => ({
      pattern: new RegExp(pattern),
      service,
    }));
  }

  serviceOf(path: string) {
    return this.routes.find((route) => route.pattern.test(path))?.service;
  }
}

describe('smoke gateway', () => {
  const environments = ['dev', 'staging', 'prod'];
  const gateway = new GatewayRoutes(
    readFileSync(join(ROOT, 'backend/infra/local/smoke-gateway.conf'), 'utf8'),
  );
  const servicesOf = (environment: string) =>
    join(ROOT, 'backend/infra/terraform/environments', environment, 'services');
  const tfvars = new TfvarsValues();
  const prefixesOf = (environment: string, service: string) =>
    tfvars.read<{ api: { route_prefixes?: string[] } | null }>(
      join(servicesOf(environment), service, 'terraform.tfvars'),
      ['api'],
    ).api?.route_prefixes ?? [];

  for (const environment of environments) {
    for (const service of readdirSync(servicesOf(environment))) {
      it(`routes every route prefix of ${service} in the ${environment} tfvars to ${service}`, () => {
        const prefixes = prefixesOf(environment, service);
        assert.ok(
          prefixes.length > 0,
          `${service} declares no route_prefixes in ${environment}`,
        );
        for (const prefix of prefixes) {
          assert.equal(gateway.serviceOf(prefix), service, prefix);
          assert.equal(gateway.serviceOf(`${prefix}/probe`), service, prefix);
        }
      });
    }
  }
});
