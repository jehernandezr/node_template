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
import { SimulatedDeploy } from './simulated-deploy.ts';
import { StagingRehearsal } from './staging-rehearsal.ts';

const USAGE = `Usage: simulated-deploy-cli.ts [--no-build] [--keep] [--gateway-port=<port>]
Applies every stack of dev on the full profile of the ${EmulatorStack.PROJECT} emulator, runs the five services on it
with deploy-smoke, rehearses a rollback and a restore, then runs the staging rehearsal (promotion, deploy, rollback,
roll forward, restore drill and the prod preview), and destroys everything.
  --no-build  uses the nt-emulator/<service>:release images already loaded, under that name or with the
              localhost/ prefix docker load gives an image saved by Podman, instead of building them
  --keep      leaves the emulator project and its volumes when it ends
Build the bundles first: pnpm nx run emulator:simulated-deploy does.`;

/** Command line of the simulated deploy: `pnpm nx run emulator:simulated-deploy`. */
export class SimulatedDeployCli {
  static ROOT = fileURLToPath(new URL('../../..', import.meta.url));
  static DEFAULT_GATEWAY_PORT = '18580';
  static FLAGS = /^--(no-build|keep|gateway-port=\d{2,5})$/;

  /**
   * Parses the arguments and runs the simulated deploy.
   * @param argv Arguments after the script name.
   * @param env Environment.
   * @returns The exit code.
   */
  static main(argv: string[], env: NodeJS.ProcessEnv): number {
    if (argv.some((arg) => !SimulatedDeployCli.FLAGS.test(arg))) {
      console.error(USAGE);
      return 2;
    }
    const port = argv.find((arg) => arg.startsWith('--gateway-port='));
    const runner = new CommandRunner();
    const root = SimulatedDeployCli.ROOT;
    const stateDir = EmulatorStack.stateDir(env);
    const stack = new EmulatorStack({
      root,
      engine: new ContainerEngine({ runner, env }),
      runner,
      sleeper: new Sleeper(),
      stateDir,
      log: (line: string): void => console.log(line),
      env,
      profile: EmulatorStack.FULL,
    });
    const endpoints = new EmulatorEndpoints(root);
    const shared = {
      root,
      stack,
      terraform: new EmulatorTerraform({
        root,
        endpoints,
        ports: stack.ports(),
      }),
      endpoints,
      runner,
      sleeper: new Sleeper(),
      log: (line: string): void => console.log(line),
      env,
      workDir: join(stateDir, 'deploy'),
      gatewayPort:
        port?.slice('--gateway-port='.length) ??
        SimulatedDeployCli.DEFAULT_GATEWAY_PORT,
    };
    return new SimulatedDeploy({
      ...shared,
      build: !argv.includes('--no-build'),
      keep: argv.includes('--keep'),
      rehearsal: new StagingRehearsal({ ...shared, stateDir }),
    }).run();
  }
}

process.exitCode = SimulatedDeployCli.main(process.argv.slice(2), process.env);
