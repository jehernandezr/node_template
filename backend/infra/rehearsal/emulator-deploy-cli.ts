import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CommandRunner } from '../scripts/command-runner.ts';
import { Sleeper } from './artifact-smoke.ts';
import { ContainerEngine, EmulatorStack } from './emulator.ts';
import { EmulatorDeploy } from './emulator-deploy.ts';

const USAGE = `Usage: emulator-deploy-cli.ts [--env=<dev|staging|prod>] [--destroy] [--record]
Deploys the values of one environment (dev by default) to the full profile of the ${EmulatorStack.PROJECT} emulator with
the steps of deploy.yml: the global stack, the artifacts of every service, then deploy-environment.sh in preview and
deploy mode, which ends with deploy-smoke. Needs terraform, crane, docker (or the Podman shim), aws and zip on the PATH.
  --destroy  destroys every stack of the environment afterwards
  --record   records the AWS calls of every Terraform run in recorded.json of the work folder, which the deploy
             policy test checks; with --destroy it holds the apply and the destroy of every stack`;

/** Command line of the emulator deploy: `pnpm nx run emulator:deploy`. */
export class EmulatorDeployCli {
  static ROOT = fileURLToPath(new URL('../../..', import.meta.url));
  static FLAGS = /^--(destroy|record|env=[a-z]+)$/;

  /**
   * Parses the arguments and runs the deploy.
   * @param argv Arguments after the script name.
   * @param env Environment.
   * @returns The exit code.
   */
  static main(argv: string[], env: NodeJS.ProcessEnv): number {
    if (argv.some((arg) => !EmulatorDeployCli.FLAGS.test(arg))) {
      console.error(USAGE);
      return 2;
    }
    const environment =
      argv.find((arg) => arg.startsWith('--env='))?.slice('--env='.length) ??
      'dev';
    const runner = new CommandRunner();
    const stateDir = EmulatorStack.stateDir(env);
    const log = (line: string): void => console.log(line);
    const stack = new EmulatorStack({
      root: EmulatorDeployCli.ROOT,
      engine: new ContainerEngine({ runner, env }),
      runner,
      sleeper: new Sleeper(),
      stateDir,
      log,
      env,
      profile: EmulatorStack.FULL,
    });
    return new EmulatorDeploy({
      root: EmulatorDeployCli.ROOT,
      environment,
      stack,
      runner,
      log,
      env,
      workDir: join(stateDir, 'deploy', environment),
      destroy: argv.includes('--destroy'),
      record: argv.includes('--record'),
    }).run();
  }
}

process.exitCode = EmulatorDeployCli.main(process.argv.slice(2), process.env);
