import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CommandRunner } from '../scripts/command-runner.ts';
import { Sleeper } from './artifact-smoke.ts';
import {
  ContainerEngine,
  EmulatorEndpoints,
  EmulatorStack,
  EmulatorTerraform,
} from './emulator.ts';
import { EmulatedAccount, EmulatorRegistry } from './staging-rehearsal.ts';
import { EmulatorRuntimeEnvironment } from './simulated-deploy.ts';

const USAGE = `Usage: emulator-pipeline-cli.ts <command> <arguments>
The steps of deploy-environment.sh and promote-service.sh the staging rehearsal replaces on the emulator
(pipeline in backend/infra/emulator/runtime.json). The rehearsal sets ENV, ECR_PREFIX, EMULATOR_STATE_DIR,
EMULATOR_INTERNAL_SECRET and EMULATOR_GATEWAY_PORT.
  one-off-task <task.json> <kind> <family> <image>
  service-stable <service> <service-base outputs file>
  crane copy <source>@<digest> <target>:<tag>`;

/** Command line of the steps the staging rehearsal replaces, called by the files of backend/infra/emulator/pipeline. */
export class EmulatorPipelineCli {
  static ROOT = fileURLToPath(new URL('../../..', import.meta.url));
  static ARGUMENTS: Record<string, number> = {
    'one-off-task': 4,
    'service-stable': 2,
    crane: 3,
  };
  static COPY = 'copy';

  /**
   * Parses the arguments and runs the step in the emulated account of `ENV`.
   * @param argv Arguments after the script name.
   * @param env Environment, from the pipeline script.
   * @returns The exit code.
   */
  static main(argv: string[], env: NodeJS.ProcessEnv): number {
    const [command, ...args] = argv;
    if (
      EmulatorPipelineCli.ARGUMENTS[command] !== args.length ||
      (command === 'crane' && args[0] !== EmulatorPipelineCli.COPY)
    ) {
      console.error(USAGE);
      return 2;
    }
    const root = EmulatorPipelineCli.ROOT;
    const runner = new CommandRunner();
    const sleeper = new Sleeper();
    const log = (line: string): void => console.error(line);
    const stateDir = EmulatorStack.stateDir(env);
    const stack = new EmulatorStack({
      root,
      engine: new ContainerEngine({ runner, env }),
      runner,
      sleeper,
      stateDir,
      log,
      env,
      profile: EmulatorStack.FULL,
    });
    const endpoints = new EmulatorEndpoints(root);
    const registry = new EmulatorRegistry({
      root,
      runner,
      engine: stack.engine,
      sleeper,
      env,
      workDir: join(
        stateDir,
        'deploy',
        EmulatedAccount.ACCOUNTS,
        env.ENV as string,
      ),
      settings: EmulatorRuntimeEnvironment.read(root).registry,
    });
    try {
      if (command === 'crane') {
        registry.copy(args[1], args[2]);
        return 0;
      }
      const account = new EmulatedAccount({
        root,
        stack,
        terraform: new EmulatorTerraform({
          root,
          endpoints,
          ports: stack.ports(),
        }),
        endpoints,
        runner,
        sleeper,
        log,
        env,
        workDir: join(stateDir, 'deploy'),
        build: false,
        keep: true,
        gatewayPort: env.EMULATOR_GATEWAY_PORT as string,
        environment: env.ENV,
        internalSecret: env.EMULATOR_INTERNAL_SECRET,
        registry,
        stateDir,
      });
      if (command === 'one-off-task') {
        const [taskFile, kind, family, image] = args;
        account.oneOffTask(taskFile, kind, family, image);
      } else {
        const [service, baseFile] = args;
        account.serviceStable(service, baseFile);
      }
      return 0;
    } catch (error) {
      console.error(`${command} failed: ${(error as Error).message}`);
      return 1;
    }
  }
}

process.exitCode = EmulatorPipelineCli.main(process.argv.slice(2), process.env);
