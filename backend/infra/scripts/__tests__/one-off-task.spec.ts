import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OneOffTask } from '../one-off-task.ts';

const TASK = {
  cluster_arn: 'arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev',
  subnet_ids: ['subnet-a', 'subnet-b'],
  security_group_ids: ['sg-migrate', 'sg-clients'],
  task_role_arn: 'arn:aws:iam::123456789012:role/nt-dev-tasks-migrate-task',
  execution_role_arn:
    'arn:aws:iam::123456789012:role/nt-dev-tasks-migrate-execution',
  log_group_name: '/ecs/nt-dev/tasks-migrate',
  cpu: 256,
  memory: 512,
  environment: { DB_USER: 'tasks_owner', AWS_REGION: 'us-east-1' },
  secrets: {
    SOME_SECRET: 'arn:aws:secretsmanager:us-east-1:123456789012:secret:x',
  },
};
const IMAGE =
  '123456789012.dkr.ecr.us-east-1.amazonaws.com/nt-dev/tasks@sha256:abc';

describe('OneOffTask', () => {
  it('registers an ARM64 Fargate task with the roles, size, environment and secrets of the output', () => {
    const definition = new OneOffTask(TASK, 'migrate').definition(
      'nt-dev-tasks-migrate',
      IMAGE,
      'us-east-1',
    );

    assert.equal(definition.family, 'nt-dev-tasks-migrate');
    assert.equal(definition.taskRoleArn, TASK.task_role_arn);
    assert.equal(definition.executionRoleArn, TASK.execution_role_arn);
    assert.deepEqual(definition.requiresCompatibilities, ['FARGATE']);
    assert.equal(definition.runtimePlatform.cpuArchitecture, 'ARM64');
    assert.deepEqual([definition.cpu, definition.memory], ['256', '512']);
    const [container] = definition.containerDefinitions;
    assert.equal(container.image, IMAGE);
    assert.deepEqual(container.environment, [
      { name: 'AWS_REGION', value: 'us-east-1' },
      { name: 'DB_USER', value: 'tasks_owner' },
    ]);
    assert.deepEqual(container.secrets, [
      { name: 'SOME_SECRET', valueFrom: TASK.secrets.SOME_SECRET },
    ]);
    assert.equal(
      container.logConfiguration.options['awslogs-group'],
      TASK.log_group_name,
    );
  });

  it('starts migrate with every database and any other kind from its own bundle', () => {
    const command = (kind: string): string[] =>
      new OneOffTask(TASK, kind).definition('f', IMAGE, 'us-east-1')
        .containerDefinitions[0].command;

    assert.deepEqual(command('migrate'), ['node', 'migrate.mjs', 'all']);
    assert.deepEqual(command('signing-keys'), ['node', 'signing-keys.mjs']);
    assert.deepEqual(command('seed'), ['node', 'seed.mjs']);
    assert.deepEqual(command('tenant-move'), ['node', 'tenant-move.mjs']);
  });

  it('runs in the private subnets without a public IP', () => {
    assert.deepEqual(new OneOffTask(TASK, 'seed').network(), {
      awsvpcConfiguration: {
        subnets: ['subnet-a', 'subnet-b'],
        securityGroups: ['sg-migrate', 'sg-clients'],
        assignPublicIp: 'DISABLED',
      },
    });
  });

  it('refuses an output without a cluster and a kind that is not a bundle name', () => {
    assert.throws(
      () => new OneOffTask({ ...TASK, cluster_arn: null }, 'migrate'),
      /no cluster/,
    );
    for (const kind of ['../seed', 'Seed', 'seed.mjs', '']) {
      assert.throws(() => new OneOffTask(TASK, kind), /Invalid/);
    }
  });

  it('reads the exit code of the stopped container', () => {
    assert.deepEqual(
      OneOffTask.outcome({
        tasks: [{ containers: [{ name: 'app', exitCode: 0 }] }],
      }),
      { exitCode: 0, reason: 'unknown' },
    );
    assert.deepEqual(
      OneOffTask.outcome({
        tasks: [
          {
            stoppedReason: 'CannotPullContainerError',
            containers: [{ name: 'app' }],
          },
        ],
      }),
      { exitCode: null, reason: 'CannotPullContainerError' },
    );
  });
});
