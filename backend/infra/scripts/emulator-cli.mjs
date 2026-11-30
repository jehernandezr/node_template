import { fileURLToPath } from 'node:url';
import { CommandRunner, Sleeper } from './artifact-smoke.mjs';
import {
  ContainerEngine,
  EmulatorEndpoints,
  EmulatorStack,
} from './emulator.mjs';

const USAGE = `Usage: emulator-cli.mjs <up|down|status|reset|env>
  up      starts the ${EmulatorStack.PROJECT} compose project and waits until LocalStack, Moto, PostgreSQL and Valkey answer
  down    stops it and keeps its volumes
  status  reports whether each emulator answers; exits 1 when one does not
  reset   removes its volumes and state and starts it again empty
  env     prints the AWS SDK and database variables for a process on this host, as NAME=value lines
CONTAINER_ENGINE=docker|podman chooses the engine; EMULATOR_STATE_DIR moves the state folder.`;

/** Command line of the emulator stack: `pnpm nx run emulator:<up|down|status|reset|env>`. */
export class EmulatorCli {
  static ROOT = fileURLToPath(new URL('../../..', import.meta.url));

  /**
   * Parses the command and runs it.
   * @param {string[]} argv Arguments after the script name.
   * @param {NodeJS.ProcessEnv} env Environment.
   * @returns {number} The exit code.
   */
  static main(argv, env) {
    const [command, ...rest] = argv;
    if (rest.length > 0 || !EmulatorCli.COMMANDS.includes(command)) {
      console.error(USAGE);
      return 2;
    }
    const runner = new CommandRunner();
    const stack = new EmulatorStack({
      root: EmulatorCli.ROOT,
      engine: new ContainerEngine({ runner, env }),
      runner,
      sleeper: new Sleeper(),
      stateDir: EmulatorStack.stateDir(env),
      log: (line) => console.log(line),
      env,
    });
    try {
      return EmulatorCli.run(command, stack);
    } catch (error) {
      console.error(error.message);
      return 1;
    }
  }

  static COMMANDS = ['up', 'down', 'status', 'reset', 'env'];

  /**
   * Runs one command against the stack.
   * @param {string} command One of `COMMANDS`.
   * @param {EmulatorStack} stack The emulator stack.
   * @returns {number} The exit code.
   */
  static run(command, stack) {
    switch (command) {
      case 'up':
        stack.up();
        return 0;
      case 'down':
        stack.down();
        return 0;
      case 'reset':
        stack.reset();
        return 0;
      case 'status':
        return stack.status() ? 0 : 1;
      default:
        for (const [name, value] of Object.entries(
          EmulatorCli.hostEnvironment(stack),
        )) {
          console.log(`${name}=${value}`);
        }
        return 0;
    }
  }

  /**
   * The variables a test, a demo or a tool on this host needs to reach the emulator stack.
   * @param {EmulatorStack} stack The emulator stack.
   * @returns {Record<string, string>} Variables by name.
   */
  static hostEnvironment(stack) {
    const ports = stack.ports();
    const endpoints = new EmulatorEndpoints(EmulatorCli.ROOT);
    return {
      AWS_REGION: 'us-east-1',
      ...endpoints.sdkEnvironment((emulator) =>
        endpoints.hostUrl(emulator, ports),
      ),
      DB_USER: EmulatorStack.DATABASE_USER,
      DB_PASSWORD: stack.databasePassword(),
      DB_INSTANCES: JSON.stringify({
        main: {
          primary: {
            host: EmulatorEndpoints.HOST,
            port: Number(ports.postgres),
          },
        },
      }),
      VALKEY_URL: `redis://${EmulatorEndpoints.HOST}:${ports.valkey}`,
    };
  }
}

process.exitCode = EmulatorCli.main(process.argv.slice(2), process.env);
