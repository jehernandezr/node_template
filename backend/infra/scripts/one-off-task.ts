/** A service-base task output, as `terraform output -json` prints it. */
export type OneOffTaskOutput = {
  cluster_arn: string | null;
  subnet_ids: string[];
  security_group_ids: string[];
  task_role_arn: string;
  execution_role_arn: string;
  log_group_name: string;
  cpu: number | string;
  memory: number | string;
  environment?: Record<string, unknown>;
  secrets?: Record<string, unknown>;
};

/** The parsed output of `aws ecs describe-tasks`, as far as the outcome of a task reads it. */
export type DescribedTasks = {
  tasks?: {
    stoppedReason?: string;
    containers?: { name: string; exitCode?: number | null; reason?: string }[];
  }[];
};

/**
 * One one-off ECS task built from a service-base output (`migrate_task`, or an entry of `one_off_tasks`): its task
 * definition with the new image, the network of `aws ecs run-task`, and the result of the stopped task. The kind
 * names the bundle it starts: `migrate` runs `migrate.mjs all`, any other kind `<kind>.mjs`.
 */
export class OneOffTask {
  static #CONTAINER = 'app';
  static #MIGRATE = 'migrate';
  static #KIND = /^[a-z][a-z0-9-]*$/;

  #task: OneOffTaskOutput;
  #kind: string;

  /**
   * @param task The service-base output: cluster_arn, subnet_ids, security_group_ids, task_role_arn, execution_role_arn, log_group_name, cpu, memory, environment and secrets.
   * @param kind `migrate` or the name of an entry of `one_off_tasks`, which is the name of its bundle.
   * @throws {Error} If the kind is not a bundle name or the output has no cluster.
   */
  constructor(task: OneOffTaskOutput, kind: string) {
    if (!OneOffTask.#KIND.test(kind)) {
      throw new Error(`Invalid one-off task ${kind}`);
    }
    if (!task?.cluster_arn) {
      throw new Error(
        `The ${kind} task has no cluster: apply the platform stack with compute first`,
      );
    }
    this.#task = task;
    this.#kind = kind;
  }

  /**
   * Input of `aws ecs register-task-definition --cli-input-json`.
   * @param family Task definition family.
   * @param image Image reference pinned by digest.
   * @param region AWS region of the log group.
   * @returns A Fargate ARM64 task definition with one container that runs the bundle of the kind.
   */
  definition(family: string, image: string, region: string) {
    const task = this.#task;
    return {
      family,
      taskRoleArn: task.task_role_arn,
      executionRoleArn: task.execution_role_arn,
      networkMode: 'awsvpc',
      requiresCompatibilities: ['FARGATE'],
      cpu: String(task.cpu),
      memory: String(task.memory),
      runtimePlatform: {
        cpuArchitecture: 'ARM64',
        operatingSystemFamily: 'LINUX',
      },
      containerDefinitions: [
        {
          name: OneOffTask.#CONTAINER,
          image,
          essential: true,
          command:
            this.#kind === OneOffTask.#MIGRATE
              ? ['node', 'migrate.mjs', 'all']
              : ['node', `${this.#kind}.mjs`],
          environment: OneOffTask.#pairs(task.environment, 'value'),
          secrets: OneOffTask.#pairs(task.secrets, 'valueFrom'),
          logConfiguration: {
            logDriver: 'awslogs',
            options: {
              'awslogs-group': task.log_group_name,
              'awslogs-region': region,
              'awslogs-stream-prefix': this.#kind,
            },
          },
        },
      ],
    };
  }

  /**
   * Value of `aws ecs run-task --network-configuration`.
   * @returns The private subnets and security groups, without a public IP.
   */
  network() {
    return {
      awsvpcConfiguration: {
        subnets: [...this.#task.subnet_ids],
        securityGroups: [...this.#task.security_group_ids],
        assignPublicIp: 'DISABLED',
      },
    };
  }

  /**
   * The cluster the task runs on.
   * @returns Cluster ARN.
   */
  get cluster(): string {
    return this.#task.cluster_arn!;
  }

  /**
   * Reads how a stopped task ended.
   * @param described Parsed output of `aws ecs describe-tasks` for the task.
   * @returns The exit code of the container, null when it never ran, and the stop reason.
   */
  static outcome(described: DescribedTasks): {
    exitCode: number | null;
    reason: string;
  } {
    const task = described.tasks?.[0];
    const container = task?.containers?.find(
      (item) => item.name === OneOffTask.#CONTAINER,
    );
    return {
      exitCode:
        typeof container?.exitCode === 'number' ? container.exitCode : null,
      reason: container?.reason ?? task?.stoppedReason ?? 'unknown',
    };
  }

  static #pairs(
    map: Record<string, unknown> | undefined,
    field: string,
  ): Record<string, string>[] {
    return Object.entries(map ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, value]) => ({ name, [field]: String(value) }));
  }
}
