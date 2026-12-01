import type { z } from 'zod';
import { DeployEnvironment } from './enums/deploy-environment.enum.js';

/**
 * A boolean configuration variable that every deployed environment must turn on, such as TLS to a data store. Only
 * `local` may turn it off.
 */
export class DeployedFlag {
  constructor(private readonly variable: string) {}

  /**
   * Whether the value may be used in the environment.
   * @param environment Deployed environment (`DEPLOY_ENVIRONMENT`).
   * @param value Value of the variable.
   * @returns True when the flag is on or the environment is `local`.
   */
  allows(environment: DeployEnvironment, value: boolean): boolean {
    return value || environment === DeployEnvironment.Local;
  }

  /**
   * Adds an issue on the variable when it is off outside `local`.
   * @param environment Deployed environment (`DEPLOY_ENVIRONMENT`).
   * @param value Value of the variable.
   * @param ctx Refinement context of the schema that holds the variable.
   */
  check(
    environment: DeployEnvironment,
    value: boolean,
    ctx: z.RefinementCtx,
  ): void {
    if (this.allows(environment, value)) {
      return;
    }
    ctx.addIssue({
      code: 'custom',
      path: [this.variable],
      message: `${this.variable} must be true in ${environment}`,
    });
  }
}
