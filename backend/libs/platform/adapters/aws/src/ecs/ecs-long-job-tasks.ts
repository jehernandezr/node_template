import {
  AssignPublicIp,
  LaunchType,
  PropagateTags,
  RunTaskCommand,
  type ECSClient,
} from '@aws-sdk/client-ecs';
import { LongJobTaskNotStartedError, LongJobTasks } from '@platform/scheduling';
import type { LongJobTasksSettings } from './long-job-tasks.config.ts';

/** Where the task of a long job runs: the values of the `LONG_JOBS_*` variables. */
export interface EcsLongJobTaskSettings {
  readonly cluster: string;
  readonly taskDefinition: string;
  readonly subnets: readonly string[];
  readonly securityGroups: readonly string[];
}

/**
 * `LongJobTasks` over ECS: `RunTask` of the service's long-job task definition on Fargate, in private subnets, with
 * the job id in `LongJobTasks.JOB_VARIABLE`. The client comes from `AwsClientFactory.ecs()` and whoever created it closes it.
 */
export class EcsLongJobTasks extends LongJobTasks {
  /** Name of the container in the long-job task definition. */
  static readonly CONTAINER = 'long-job';

  constructor(
    private readonly client: ECSClient,
    private readonly settings: EcsLongJobTaskSettings,
  ) {
    super();
  }

  /**
   * Reads where the tasks run from the `LONG_JOBS_*` variables.
   * @param settings The validated variables.
   * @returns The settings, or `null` when the service starts no task.
   */
  static settingsOf(
    settings: LongJobTasksSettings,
  ): EcsLongJobTaskSettings | null {
    const {
      LONG_JOBS_TASK_DEFINITION: taskDefinition,
      LONG_JOBS_CLUSTER: cluster,
      LONG_JOBS_SUBNETS: subnets,
      LONG_JOBS_SECURITY_GROUPS: securityGroups,
    } = settings;
    if (
      taskDefinition === undefined ||
      cluster === undefined ||
      subnets === undefined ||
      securityGroups === undefined
    ) {
      return null;
    }
    return { taskDefinition, cluster, subnets, securityGroups };
  }

  /**
   * Sends `RunTask` with the job id and returns once ECS accepted it.
   * @throws LongJobTaskNotStartedError if ECS answers a failure or no task, such as for lack of capacity.
   */
  override async launch(jobId: string): Promise<void> {
    const response = await this.client.send(
      new RunTaskCommand({
        cluster: this.settings.cluster,
        taskDefinition: this.settings.taskDefinition,
        launchType: LaunchType.FARGATE,
        count: 1,
        startedBy: jobId,
        propagateTags: PropagateTags.TASK_DEFINITION,
        networkConfiguration: {
          awsvpcConfiguration: {
            subnets: [...this.settings.subnets],
            securityGroups: [...this.settings.securityGroups],
            assignPublicIp: AssignPublicIp.DISABLED,
          },
        },
        overrides: {
          containerOverrides: [
            {
              name: EcsLongJobTasks.CONTAINER,
              environment: [{ name: LongJobTasks.JOB_VARIABLE, value: jobId }],
            },
          ],
        },
      }),
    );
    const failure = response.failures?.[0];
    if (failure !== undefined || (response.tasks ?? []).length === 0) {
      throw new LongJobTaskNotStartedError(
        jobId,
        failure?.reason ?? 'ECS started no task',
      );
    }
  }
}
