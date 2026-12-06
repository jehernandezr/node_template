import { DeployEnvironment } from './enums/deploy-environment.enum.ts';
import { NodeEnv } from './enums/node-env.enum.ts';
import { ConfigValidationError } from './errors/config-validation.error.ts';

/** The variables that tell a built artifact from a development process and name its environment. */
enum BuiltArtifactVariable {
  NodeEnv = 'NODE_ENV',
  DeployEnvironment = 'DEPLOY_ENVIRONMENT',
}

/**
 * A built artifact (`NODE_ENV=production`, which every image and Lambda sets) must name its `DEPLOY_ENVIRONMENT`.
 * Without it the process would run as `local` and switch every environment safeguard off (ADR 0044). A development
 * process without the variable is still `local`.
 */
export class BuiltArtifactEnvironment {
  static readonly MESSAGE =
    'DEPLOY_ENVIRONMENT is required when NODE_ENV is production; set local explicitly to run a built artifact locally';

  /**
   * Whether a process may not start because it is built and names no environment.
   * @param nodeEnv The `NODE_ENV` of the process.
   * @param deployEnvironment The `DEPLOY_ENVIRONMENT` of the process.
   * @returns True when the environment is missing in a built artifact.
   */
  static missing(
    nodeEnv: string | undefined,
    deployEnvironment: string | undefined,
  ): boolean {
    return nodeEnv === NodeEnv.Production && deployEnvironment === undefined;
  }

  /**
   * Reads the deploy environment of a process from its variables.
   * @param env Environment variables.
   * @returns `DEPLOY_ENVIRONMENT`, or `local` in a development process that names none.
   * @throws ConfigValidationError in a built artifact that names none.
   */
  static of(env: Readonly<Record<string, string | undefined>>): string {
    const environment = env[BuiltArtifactVariable.DeployEnvironment];
    if (
      BuiltArtifactEnvironment.missing(
        env[BuiltArtifactVariable.NodeEnv],
        environment,
      )
    ) {
      throw new ConfigValidationError([
        {
          path: BuiltArtifactVariable.DeployEnvironment,
          code: 'custom',
          message: BuiltArtifactEnvironment.MESSAGE,
        },
      ]);
    }
    return environment ?? DeployEnvironment.Local;
  }
}
