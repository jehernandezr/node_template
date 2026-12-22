import { RunTaskCommand, type RunTaskCommandInput } from '@aws-sdk/client-ecs';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  LongJobTaskNotStartedError,
  LongJobTasks,
  SchedulingErrorCode,
} from '@platform/scheduling';
import { FakeEcsClient } from '../../__tests__/utils/doubles/fake-ecs-client.ts';
import { EcsLongJobTasks } from '../ecs-long-job-tasks.ts';

const SETTINGS = {
  cluster: 'acme-dev',
  taskDefinition: 'acme-dev-billing-long-job',
  subnets: ['subnet-a', 'subnet-b'],
  securityGroups: ['sg-task'],
};

const JOB_ID = new SequentialIdGenerator().next().toString();

describe('EcsLongJobTasks', () => {
  it('runs the long-job task on Fargate in the private subnets with the job id', async () => {
    const client = new FakeEcsClient().on(RunTaskCommand, () => ({
      tasks: [{ taskArn: 'arn:task' }],
      failures: [],
    }));

    await new EcsLongJobTasks(client, SETTINGS).launch(JOB_ID);

    const input = client.sentOf(RunTaskCommand)[0]
      ?.input as RunTaskCommandInput;
    expect(input).toMatchObject({
      cluster: 'acme-dev',
      taskDefinition: 'acme-dev-billing-long-job',
      launchType: 'FARGATE',
      count: 1,
      startedBy: JOB_ID,
      networkConfiguration: {
        awsvpcConfiguration: {
          subnets: ['subnet-a', 'subnet-b'],
          securityGroups: ['sg-task'],
          assignPublicIp: 'DISABLED',
        },
      },
      overrides: {
        containerOverrides: [
          {
            name: EcsLongJobTasks.CONTAINER,
            environment: [{ name: LongJobTasks.JOB_VARIABLE, value: JOB_ID }],
          },
        ],
      },
    });
  });

  it('fails with the reason ECS gives when it starts no task', async () => {
    const client = new FakeEcsClient().on(RunTaskCommand, () => ({
      tasks: [],
      failures: [{ reason: 'RESOURCE:MEMORY' }],
    }));

    const launch = new EcsLongJobTasks(client, SETTINGS).launch(JOB_ID);

    await expect(launch).rejects.toBeInstanceOf(LongJobTaskNotStartedError);
    await expect(launch).rejects.toMatchObject({
      code: SchedulingErrorCode.TaskNotStarted,
      details: { jobId: JOB_ID, reason: 'RESOURCE:MEMORY' },
    });
  });

  it('fails when ECS answers neither a task nor a failure', async () => {
    const client = new FakeEcsClient();

    await expect(
      new EcsLongJobTasks(client, SETTINGS).launch(JOB_ID),
    ).rejects.toMatchObject({ details: { reason: 'ECS started no task' } });
  });
});
