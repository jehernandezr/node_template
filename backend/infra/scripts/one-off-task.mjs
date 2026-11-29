/**
 * The one-off tasks the deploy job runs with the new image, and the bundle each one starts (ADR 0043).
 */
export const OneOffKind = Object.freeze({
  migrate: 'migrate',
  signingKeys: 'signing-keys',
  seed: 'seed',
});

const COMMANDS = Object.freeze({
  [OneOffKind.migrate]: ['node', 'migrate.mjs', 'all'],
  [OneOffKind.signingKeys]: ['node', 'signing-keys.mjs'],
  [OneOffKind.seed]: ['node', 'seed.mjs'],
});

/**
 * One one-off ECS task built from a service-base output (`migrate_task`, `one_off_task` or `signing_keys_task`): its
 * task definition with the new image, the network of `aws ecs run-task`, and the result of the stopped task.
 */
export class OneOffTask {
  static #CONTAINER = 'app';

  #task;
  #kind;

  /**
   * @param {object} task The service-base output: cluster_arn, subnet_ids, security_group_ids, task_role_arn, execution_role_arn, log_group_name, cpu, memory, environment and secrets.
   * @param {string} kind A OneOffKind value.
   * @throws {Error} If the kind is unknown or the output has no cluster.
   */
  constructor(task, kind) {
    if (!Object.hasOwn(COMMANDS, kind)) {
      throw new Error(`Unknown one-off task ${kind}`);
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
   * @param {string} family Task definition family.
   * @param {string} image Image reference pinned by digest.
   * @param {string} region AWS region of the log group.
   * @returns {object} A Fargate ARM64 task definition with one container that runs the bundle of the kind.
   */
  definition(family, image, region) {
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
          command: [...COMMANDS[this.#kind]],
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
   * @returns {object} The private subnets and security groups, without a public IP.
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
   * @returns {string} Cluster ARN.
   */
  get cluster() {
    return this.#task.cluster_arn;
  }

  /**
   * Reads how a stopped task ended.
   * @param {object} described Parsed output of `aws ecs describe-tasks` for the task.
   * @returns {{ exitCode: number | null, reason: string }} The exit code of the container, null when it never ran, and the stop reason.
   */
  static outcome(described) {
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

  static #pairs(map, field) {
    return Object.entries(map ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, value]) => ({ name, [field]: String(value) }));
  }
}
