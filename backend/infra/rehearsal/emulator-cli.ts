import { fileURLToPath } from 'node:url';
import { CommandRunner } from '../scripts/command-runner.ts';
import { Sleeper } from './artifact-smoke.ts';
import {
  ContainerEngine,
  EmulatorCertificates,
  EmulatorEndpoints,
  EmulatorRouter,
  EmulatorStack,
  ShellAssignments,
} from './emulator.ts';

const USAGE = `Usage: emulator-cli.ts <up|down|status|reset|env> [--profile light|full]
  up      starts the ${EmulatorStack.PROJECT} compose project and waits until every emulator of the profile answers
  down    stops it, in either profile, and keeps its volumes
  status  reports whether each emulator answers; exits 1 when one does not
  reset   removes its volumes and state and starts it again empty
  env     prints the AWS endpoint and test credentials, database, Valkey and telemetry variables for a process or a
          Terraform run on this host, as NAME='value' lines;
          in the full profile the database variables use TLS and trust the emulator CA
--profile light (the default for up) runs the aws router (the one AWS endpoint), LocalStack, Moto, one PostgreSQL, a
standalone Valkey and OpenObserve; full
adds a streaming replica, a Valkey cluster and Lambda containers; its PostgreSQL and Valkey cluster serve TLS
with a CA kept in the state folder. Without it, a command uses the profile last
started. CONTAINER_ENGINE=docker|podman chooses the engine; EMULATOR_STATE_DIR moves the state folder.`;

/** Command line of the emulator stack: `pnpm nx run emulator:<up|down|status|reset|env>`. */
export class EmulatorCli {
  static ROOT = fileURLToPath(new URL('../../..', import.meta.url));

  /**
   * Parses the command and runs it.
   * @param argv Arguments after the script name.
   * @param env Environment.
   * @returns The exit code.
   */
  static main(argv: string[], env: NodeJS.ProcessEnv): number {
    const parsed = EmulatorCli.parse(argv);
    if (parsed === undefined) {
      console.error(USAGE);
      return 2;
    }
    const runner = new CommandRunner();
    const stateDir = EmulatorStack.stateDir(env);
    try {
      const stack = new EmulatorStack({
        root: EmulatorCli.ROOT,
        engine: new ContainerEngine({ runner, env }),
        runner,
        sleeper: new Sleeper(),
        stateDir,
        log: (line) => console.log(line),
        env,
        profile: EmulatorStack.profileFor(parsed.profile, stateDir),
      });
      return EmulatorCli.run(parsed.command, stack);
    } catch (error) {
      console.error((error as Error).message);
      return 1;
    }
  }

  static COMMANDS = ['up', 'down', 'status', 'reset', 'env'];

  /**
   * The hosts a client on this host reaches directly instead of through the proxy of the full profile: the AWS
   * endpoint and the published ports of the emulator.
   */
  static NO_PROXY =
    'localhost,127.0.0.1,localhost.localstack.cloud,.localhost.localstack.cloud';
  static PROFILE = '--profile';

  /**
   * Reads the command and the optional profile.
   * @param argv Arguments after the script name.
   * @returns The command, or nothing when the
   *   arguments are not valid.
   */
  static parse(
    argv: string[],
  ): { command: string; profile: string | undefined } | undefined {
    const [command, ...rest] = argv;
    if (!EmulatorCli.COMMANDS.includes(command)) return undefined;
    if (rest.length === 0) return { command, profile: undefined };
    if (rest.length === 1 && rest[0].startsWith(`${EmulatorCli.PROFILE}=`)) {
      return {
        command,
        profile: rest[0].slice(EmulatorCli.PROFILE.length + 1),
      };
    }
    if (rest.length === 2 && rest[0] === EmulatorCli.PROFILE) {
      return { command, profile: rest[1] };
    }
    return undefined;
  }

  /**
   * Runs one command against the stack.
   * @param command One of `COMMANDS`.
   * @param stack The emulator stack.
   * @returns The exit code.
   */
  static run(command: string, stack: EmulatorStack): number {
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
        for (const line of ShellAssignments.lines(
          EmulatorCli.hostEnvironment(stack),
        )) {
          console.log(line);
        }
        return 0;
    }
  }

  /**
   * The variables a test, a demo or a tool on this host needs to reach the emulator stack; in the full profile also
   * the HTTP proxy through which it reaches the data planes at the names AWS and Route 53 give them.
   * @param stack The emulator stack.
   * @returns Variables by name.
   */
  static hostEnvironment(stack: EmulatorStack): Record<string, string> {
    const ports = stack.ports();
    const replicas = stack.isFull()
      ? [
          {
            host: EmulatorEndpoints.HOST,
            port: Number(ports['postgres-replica']),
          },
        ]
      : [];
    const login = stack.openObserveLogin();
    const proxy = `http://${EmulatorEndpoints.HOST}:${ports.proxy}`;
    const tls: Record<string, string> = stack.isFull()
      ? {
          DB_SSL: 'true',
          NODE_EXTRA_CA_CERTS: stack.certificates.file(EmulatorCertificates.CA),
          HTTPS_PROXY: proxy,
          HTTP_PROXY: proxy,
          NO_PROXY: EmulatorCli.NO_PROXY,
          NODE_USE_ENV_PROXY: '1',
        }
      : {};
    return {
      AWS_REGION: 'us-east-1',
      AWS_ENDPOINT_URL: `http://${EmulatorRouter.DOMAIN}:${ports.aws}`,
      AWS_ACCESS_KEY_ID: EmulatorEndpoints.CREDENTIAL,
      AWS_SECRET_ACCESS_KEY: EmulatorEndpoints.CREDENTIAL,
      DB_USER: EmulatorStack.DATABASE_USER,
      DB_PASSWORD: stack.databasePassword(),
      DB_INSTANCES: JSON.stringify({
        main: {
          primary: {
            host: EmulatorEndpoints.HOST,
            port: Number(ports.postgres),
          },
          replicas,
        },
      }),
      VALKEY_URL: `redis://${EmulatorEndpoints.HOST}:${ports.valkey}`,
      ...tls,
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://${EmulatorEndpoints.HOST}:${ports.openobserve}/api/default`,
      OTEL_EXPORTER_OTLP_HEADERS: `Authorization=Basic%20${Buffer.from(`${login.email}:${login.password}`).toString('base64')}`,
    };
  }
}

process.exitCode = EmulatorCli.main(process.argv.slice(2), process.env);
