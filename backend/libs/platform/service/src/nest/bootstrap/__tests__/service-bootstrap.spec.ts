import type { AbstractHttpAdapter } from '@nestjs/core';
import {
  defineEvent,
  defineQueue,
  defineServiceContract,
  defineTopic,
} from '@contracts/platform';
import { SqsConsumerModule } from '@platform/adapters-aws/nest';
import { LongJobRunner, LongJobTasks } from '@platform/scheduling';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { z } from 'zod';
import { InvalidServiceDefinitionError } from '../../../errors/invalid-service-definition.error.ts';
import { ServiceDefinitionBuilder } from '../../../__tests__/utils/service-definition.builder.ts';
import { LatticeTargetServer } from '../../runtime/lattice-target-server.ts';
import { ServiceHostModule } from '../../runtime/service-host.module.ts';
import { ServiceBootstrap } from '../service-bootstrap.ts';
import { AdoptingLongJobRunner } from './utils/adopting-long-job-runner.ts';
import { AddressedLatticeTarget } from './utils/addressed-lattice-target.ts';
import { BootstrapStep } from './utils/bootstrap-step.enum.ts';
import { RecordingNestApplication } from './utils/recording-nest-application.ts';
import { ModuleTree } from './utils/module-tree.ts';
import { RecordingApplicationFactory } from './utils/recording-application-factory.ts';
import { RecordingHttpConfigurer } from './utils/recording-http-configurer.ts';
import { RecordingTerminationTarget } from './utils/recording-termination-target.ts';

const ProbeRecorded = defineEvent({
  type: 'identity.probe.recorded.v1',
  payload: z.object({ probeId: z.string() }),
  description: 'A probe was recorded.',
});

const LISTENING_SERVER = { address: '127.0.0.1', family: 'IPv4', port: 4321 };

describe('ServiceBootstrap', () => {
  const definition = ServiceDefinitionBuilder.aDefinition('identity').build();
  const env = { SERVICE_NAME: 'identity' };
  let steps: BootstrapStep[];
  let termination: RecordingTerminationTarget;

  beforeEach(() => {
    steps = [];
    termination = new RecordingTerminationTarget();
  });

  describe('http', () => {
    it('configures and listens, in that order, and stops on a termination signal', async () => {
      const applications = new RecordingApplicationFactory(
        new RecordingNestApplication(steps, LISTENING_SERVER),
      );

      await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications,
        http: { configurer: new RecordingHttpConfigurer(steps) },
      });

      expect(steps).toEqual([BootstrapStep.Configure, BootstrapStep.Listen]);
      expect(termination.listeners()).toBeGreaterThan(0);
    });

    it('closes the application and rethrows when listen fails', async () => {
      const app = new RecordingNestApplication(
        steps,
        LISTENING_SERVER,
      ).failListen(new Error('address already in use'));

      await expect(
        ServiceBootstrap.http(definition, {
          env,
          termination,
          applications: new RecordingApplicationFactory(app),
        }),
      ).rejects.toThrow('address already in use');
      expect(steps).toEqual([BootstrapStep.Listen, BootstrapStep.Close]);
      expect(termination.listeners()).toBe(0);
    });

    it('listens on port 3000 and host 0.0.0.0 by default', async () => {
      const app = new RecordingNestApplication(steps, LISTENING_SERVER);

      await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(app),
      });

      expect(app.listened).toEqual([{ port: 3000, host: '0.0.0.0' }]);
    });

    it('creates the application with the adapter of the options', async () => {
      const applications = new RecordingApplicationFactory(
        new RecordingNestApplication(steps, LISTENING_SERVER),
      );
      const adapter = {} as AbstractHttpAdapter;

      await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications,
        http: { adapter },
      });

      expect(applications.requests.map((request) => request.adapter)).toEqual([
        adapter,
      ]);
    });

    it('returns the definition name and the listening address', async () => {
      const running = await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(
          new RecordingNestApplication(steps, LISTENING_SERVER),
        ),
      });

      expect(running.name).toBe('identity');
      expect(running.address).toEqual({ host: '127.0.0.1', port: 4321 });
    });

    it('listens on the Lattice target port of the options, on the same host', async () => {
      const latticeTarget = new AddressedLatticeTarget({
        host: '10.0.0.5',
        port: 3001,
      });

      const running = await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(
          new RecordingNestApplication(
            steps,
            LISTENING_SERVER,
            new Map([[LatticeTargetServer, latticeTarget]]),
          ),
        ),
        http: { host: '10.0.0.5', latticePort: 3001 },
      });

      expect(latticeTarget.listened).toEqual([
        { port: 3001, hostname: '10.0.0.5' },
      ]);
      expect(running.latticeAddress).toEqual({ host: '10.0.0.5', port: 3001 });
    });

    it('has no Lattice target listener without a Lattice port', async () => {
      const running = await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(
          new RecordingNestApplication(steps, LISTENING_SERVER),
        ),
      });

      expect(running.latticeAddress).toBeNull();
    });

    it('leaves the address undefined when the server reports a string', async () => {
      const running = await ServiceBootstrap.http(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(
          new RecordingNestApplication(steps, '/tmp/socket'),
        ),
      });

      expect(running.address).toBeNull();
    });

    it('rejects an invalid definition without creating the application', async () => {
      const applications = new RecordingApplicationFactory(
        new RecordingNestApplication(steps, LISTENING_SERVER),
      );
      const invalid = ServiceDefinitionBuilder.aDefinition('identity')
        .with({ name: 'other' })
        .build();

      await expect(
        ServiceBootstrap.http(invalid, { env, applications, termination }),
      ).rejects.toThrow(InvalidServiceDefinitionError);
      expect(applications.requests).toEqual([]);
    });

    it('hosts the service root module with the env of the options', async () => {
      const applications = new RecordingApplicationFactory(
        new RecordingNestApplication(steps, LISTENING_SERVER),
      );

      await ServiceBootstrap.http(definition, {
        env,
        applications,
        termination,
      });

      const [request] = applications.requests;
      expect(request?.module.module).toBe(ServiceHostModule);
      expect(request?.module.imports).toContain(definition.rootModule);
      expect(new ModuleTree(request?.module).reaches(env)).toBe(true);
    });
  });

  describe('worker', () => {
    it('stops on a termination signal without listening on a port', async () => {
      await ServiceBootstrap.worker(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(
          new RecordingNestApplication(steps, null),
        ),
      });

      expect(steps).toEqual([]);
      expect(termination.listeners()).toBeGreaterThan(0);
    });

    it.each([
      [
        'a worker polls the queues of its contract',
        ServiceBootstrap.worker,
        true,
      ],
      ['a one-off task polls nothing', ServiceBootstrap.task, false],
    ])('%s', async (_, start, consumes) => {
      const topic = defineTopic({
        name: 'identity-probe-events',
        events: [ProbeRecorded],
        description: 'Probe events.',
      });
      const withQueue = ServiceDefinitionBuilder.aDefinition('identity')
        .with({
          contract: defineServiceContract({
            service: 'identity',
            description: 'Service with a queue.',
            events: { probeRecorded: ProbeRecorded },
            topics: { topic },
            queues: {
              probe: defineQueue({
                name: 'identity-probe',
                subscriptions: [{ topic }],
                description: 'Probe queue.',
              }),
            },
          }),
        })
        .build();
      const applications = new RecordingApplicationFactory(
        new RecordingNestApplication(steps, null),
      );

      await start(withQueue, {
        env: { ...env, AWS_REGION: 'us-east-1' },
        termination,
        applications,
      });

      expect(
        new ModuleTree(applications.requests[0]?.module).reaches(
          SqsConsumerModule,
        ),
      ).toBe(consumes);
    });

    it('returns a running service without an address', async () => {
      const running = await ServiceBootstrap.worker(definition, {
        env,
        termination,
        applications: new RecordingApplicationFactory(
          new RecordingNestApplication(steps, null),
        ),
      });

      expect(running.name).toBe('identity');
      expect(running.address).toBeNull();
    });
  });

  describe('longJob', () => {
    const jobId = new SequentialIdGenerator().next().toString();

    it.each([true, false])(
      'adopts the job of its variable, answers %s as the runner does and stops',
      async (running) => {
        const runner = new AdoptingLongJobRunner(running);
        const applications = new RecordingApplicationFactory(
          new RecordingNestApplication(
            steps,
            null,
            new Map([[LongJobRunner, runner]]),
          ),
        );

        const adopted = await ServiceBootstrap.longJob(definition, {
          env: { ...env, [LongJobTasks.JOB_VARIABLE]: jobId },
          termination,
          applications,
        });

        expect(adopted).toBe(running);
        expect(runner.adopted).toEqual([jobId]);
        expect(steps).toEqual([BootstrapStep.Close]);
      },
    );

    it('refuses to start without the job variable', async () => {
      const applications = new RecordingApplicationFactory(
        new RecordingNestApplication(steps, null),
      );

      await expect(
        ServiceBootstrap.longJob(definition, {
          env,
          termination,
          applications,
        }),
      ).rejects.toThrow(LongJobTasks.JOB_VARIABLE);
      expect(applications.requests).toEqual([]);
    });
  });
});
