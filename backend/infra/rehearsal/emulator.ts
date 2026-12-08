import { generateKeyPairSync, randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import type { CommandRunner } from '../scripts/command-runner.ts';
import type { Sleeper } from './artifact-smoke.ts';

/**
 * The container engine of the host, Docker or Podman, and what it can do. `CONTAINER_ENGINE` chooses it; otherwise
 * Docker when its CLI answers and Podman when it does not.
 */
export class ContainerEngine {
  runner: CommandRunner;
  env: NodeJS.ProcessEnv;
  chosen: string | undefined;

  static DOCKER = 'docker';
  static PODMAN = 'podman';
  static MEMORY_CONTROLLER = 'memory';
  static UNIX = 'unix://';
  static DOCKER_SOCKET = '/var/run/docker.sock';

  /**
   * @param options How to run
   *   commands and the environment that may name the engine.
   */
  constructor(options: { runner: CommandRunner; env: NodeJS.ProcessEnv }) {
    this.runner = options.runner;
    this.env = options.env;
    this.chosen = undefined;
  }

  /**
   * The engine CLI.
   * @returns `docker` or `podman`.
   * @throws Error when `CONTAINER_ENGINE` names another engine.
   */
  name(): string {
    if (this.chosen !== undefined) return this.chosen;
    const requested = this.env.CONTAINER_ENGINE;
    if (requested !== undefined && requested !== '') {
      if (
        ![ContainerEngine.DOCKER, ContainerEngine.PODMAN].includes(requested)
      ) {
        throw new Error(
          `CONTAINER_ENGINE must be docker or podman, not ${requested}`,
        );
      }
      this.chosen = requested;
      return this.chosen;
    }
    this.chosen = this.#answers(ContainerEngine.DOCKER, ['version'])
      ? ContainerEngine.DOCKER
      : ContainerEngine.PODMAN;
    return this.chosen;
  }

  /**
   * Whether the engine can enforce memory limits. Rootless Podman without the memory cgroup controller delegated to
   * the user cannot, and refuses to start a container that has one.
   * @returns False only for a Podman host whose cgroups lack the memory controller.
   */
  limitsMemory(): boolean {
    if (this.name() !== ContainerEngine.PODMAN) return true;
    const result = this.runner.run(ContainerEngine.PODMAN, [
      'info',
      '--format',
      '{{.Host.CgroupControllers}}',
    ]);
    return (
      result.status === 0 &&
      result.stdout.includes(ContainerEngine.MEMORY_CONTROLLER)
    );
  }

  /**
   * The path of the engine API socket on this host, which LocalStack mounts to start Lambda containers: the one
   * `DOCKER_HOST` names, else the socket Podman reports, else the Docker default.
   * @returns Absolute path of a Unix socket.
   * @throws Error when `DOCKER_HOST` names a remote engine, which a container cannot mount.
   */
  socket(): string {
    const host = this.env.DOCKER_HOST;
    if (host !== undefined && host !== '') {
      if (!host.startsWith(ContainerEngine.UNIX)) {
        throw new Error(
          `DOCKER_HOST=${host} is not a local socket; the full profile mounts the engine socket into LocalStack`,
        );
      }
      return host.slice(ContainerEngine.UNIX.length);
    }
    if (this.name() === ContainerEngine.PODMAN) {
      const result = this.runner.run(ContainerEngine.PODMAN, [
        'info',
        '--format',
        '{{.Host.RemoteSocket.Path}}',
      ]);
      const path = result.stdout.trim();
      if (result.status === 0 && path !== '') return path;
    }
    return ContainerEngine.DOCKER_SOCKET;
  }

  #answers(command: string, args: string[]): boolean {
    try {
      return this.runner.run(command, args).status === 0;
    } catch {
      return false;
    }
  }
}

/**
 * Which emulator answers each AWS service (`backend/infra/emulator/endpoints.json`), and the endpoint settings that
 * follow from it: the provider override every Terraform stack gets against the emulator, and the AWS SDK variables
 * for the services and for tools on the host.
 */
export class EmulatorEndpoints {
  emulators: Record<string, { service: string; port: number }>;
  endpoints: Record<string, string>;
  fallback: string;

  static FILE = 'backend/infra/emulator/endpoints.json';
  static HOST = '127.0.0.1';
  static CREDENTIAL = 'test';
  static SDK_SERVICE_NAMES = {
    cloudwatch: 'CLOUDWATCH',
    events: 'EVENTBRIDGE',
    kms: 'KMS',
    logs: 'CLOUDWATCH_LOGS',
    s3: 'S3',
    secretsmanager: 'SECRETS_MANAGER',
    ses: 'SES',
    sesv2: 'SESV2',
    sns: 'SNS',
    sqs: 'SQS',
    ssm: 'SSM',
    sts: 'STS',
    lambda: 'LAMBDA',
    elasticache: 'ELASTICACHE',
    rds: 'RDS',
    ecs: 'ECS',
    ecr: 'ECR',
    ec2: 'EC2',
    elbv2: 'ELASTIC_LOAD_BALANCING_V2',
    iam: 'IAM',
    route53: 'ROUTE_53',
  };

  /**
   * @param root Repository root.
   */
  constructor(root: string) {
    const file = JSON.parse(
      readFileSync(join(root, EmulatorEndpoints.FILE), 'utf8'),
    );
    this.emulators = file.emulators;
    this.endpoints = file.endpoints;
    this.fallback = file.fallback;
  }

  /**
   * The emulator that answers a service.
   * @param service Endpoint name of the Terraform AWS provider, such as `sqs`.
   * @returns `localstack` or `moto`.
   * @throws Error when the service has no emulator.
   */
  emulatorOf(service: string): string {
    const emulator = this.endpoints[service];
    if (emulator === undefined) {
      throw new Error(
        `${EmulatorEndpoints.FILE} has no emulator for ${service}`,
      );
    }
    return emulator;
  }

  /**
   * The URL of an emulator from the host, through the port it publishes.
   * @param emulator `localstack` or `moto`.
   * @param ports Published port by emulator.
   * @returns The URL.
   */
  hostUrl(emulator: string, ports: Record<string, string>): string {
    return `http://${EmulatorEndpoints.HOST}:${ports[emulator]}`;
  }

  /**
   * The URL of an emulator from a container on the emulator network.
   * @param emulator `localstack` or `moto`.
   * @returns The URL.
   */
  networkUrl(emulator: string): string {
    const { service, port } = this.emulators[emulator];
    return `http://${service}:${port}`;
  }

  /**
   * The Terraform override file of a stack: every `aws` provider of the stack, the default one and each alias, with
   * no AWS validation and every endpoint at its emulator; the S3
   * backend and the remote states it reads on LocalStack. The credentials come from the environment of the command,
   * whose access key names the emulated account (LocalStack takes a 12-digit access key as the account id), so one
   * work tree serves every account.
   * @param stack `aliases`, the provider aliases the stack declares; `ports`, the published ports by
   *   emulator; `readsRemoteState`, whether it defines `remote_state_config`.
   * @returns HCL text.
   */
  terraformOverride(stack: {
    aliases: string[];
    ports: Record<string, string>;
    readsRemoteState: boolean;
  }): string {
    const state = this.hostUrl(this.emulatorOf('s3'), stack.ports);
    const endpoints = Object.keys(this.endpoints)
      .sort()
      .map(
        (service) =>
          `    ${service} = "${this.hostUrl(this.endpoints[service], stack.ports)}"`,
      )
      .join('\n');
    const skips = [
      'skip_credentials_validation = true',
      'skip_metadata_api_check     = true',
      'skip_requesting_account_id  = true',
      'skip_region_validation      = true',
    ];
    const provider = (alias: string | undefined): string =>
      [
        'provider "aws" {',
        ...(alias === undefined ? [] : [`  alias = "${alias}"`]),
        ...skips.map((line) => `  ${line}`),
        '  s3_use_path_style           = true',
        '  max_retries                 = 5',
        '',
        '  endpoints {',
        endpoints,
        '  }',
        '}',
      ].join('\n');
    const backend = [
      'terraform {',
      '  backend "s3" {',
      `    endpoints                   = { s3 = "${state}" }`,
      ...skips.map((line) => `    ${line}`),
      '    use_path_style              = true',
      '    skip_s3_checksum            = true',
      '  }',
      '}',
    ].join('\n');
    const remoteState = [
      'locals {',
      '  remote_state_config = {',
      '    bucket                      = var.state_bucket',
      '    region                      = coalesce(var.state_region, var.region)',
      `    endpoints                   = { s3 = "${state}" }`,
      ...skips.map((line) => `    ${line}`),
      '    use_path_style              = true',
      '  }',
      '}',
    ].join('\n');
    return `${[
      '# Generated by backend/infra/rehearsal/emulator.ts for the emulator only.',
      backend,
      provider(undefined),
      ...stack.aliases.map((alias) => provider(alias)),
      ...(stack.readsRemoteState ? [remoteState] : []),
    ].join('\n\n')}\n`;
  }

  /**
   * The AWS SDK variables that send every call to its emulator, with test credentials: one
   * `AWS_ENDPOINT_URL_<SERVICE>` per service, which the SDK reads by itself. No `AWS_ENDPOINT_URL`: the AWS adapter
   * would give that one endpoint to every client, and the services do not share one emulator.
   * @param urlOf The URL of an emulator, from the host or from the network.
   * @param accessKey The access key, which names the emulated account; the default account by default.
   * @returns Variables by name.
   */
  sdkEnvironment(
    urlOf: (emulator: string) => string,
    accessKey: string = EmulatorEndpoints.CREDENTIAL,
  ): Record<string, string> {
    return {
      AWS_ACCESS_KEY_ID: accessKey,
      AWS_SECRET_ACCESS_KEY: EmulatorEndpoints.CREDENTIAL,
      ...Object.fromEntries(
        Object.entries(EmulatorEndpoints.SDK_SERVICE_NAMES).map(
          ([service, name]) => [
            `AWS_ENDPOINT_URL_${name}`,
            urlOf(this.emulatorOf(service)),
          ],
        ),
      ),
    };
  }
}

/**
 * The TLS material of the full profile, kept in the state folder: a certificate authority the emulator creates once
 * and one server certificate it signs for every data store host, so the PostgreSQL primary, its replica and the
 * Valkey cluster serve TLS as RDS Proxy, the replicas and the serverless cache do. Node writes the keys and `openssl`
 * signs the certificates. The containers read the files at `CONTAINER_DIR`, and the services trust the CA through
 * `NODE_EXTRA_CA_CERTS`, the variable that carries the RDS bundle in AWS.
 */
export class EmulatorCertificates {
  dir: string;
  runner: CommandRunner;

  static FOLDER = 'tls';
  static CONTAINER_DIR = '/emulator/tls';
  static CA = 'ca.pem';
  static CA_KEY = 'ca.key';
  static SERVER = 'server.pem';
  static SERVER_KEY = 'server.key';
  static REQUEST = 'server.csr';
  static EXTENSIONS = 'server.ext';
  static DAYS = '825';
  static RENEW_SECONDS = String(7 * 24 * 60 * 60);
  static KEY_BITS = 2048;
  static HOSTS = [
    'postgres',
    'postgres-replica',
    'valkey-cluster-1',
    'valkey-cluster-2',
    'valkey-cluster-3',
    'localhost',
  ];
  static ADDRESSES = ['127.0.0.1'];

  /**
   * @param options The state folder of
   *   the emulator and how to run `openssl`.
   */
  constructor(options: { stateDir: string; runner: CommandRunner }) {
    this.dir = join(options.stateDir, EmulatorCertificates.FOLDER);
    this.runner = options.runner;
  }

  /**
   * The path of a file of the material on this host.
   * @param name One of `CA`, `SERVER` or `SERVER_KEY`.
   * @returns Absolute path.
   */
  file(name: string): string {
    return join(this.dir, name);
  }

  /**
   * The path of the CA certificate inside a container that mounts the material.
   * @returns Absolute path.
   */
  static containerCa(): string {
    return `${EmulatorCertificates.CONTAINER_DIR}/${EmulatorCertificates.CA}`;
  }

  /**
   * Creates the CA and the server certificate unless the state folder already holds current material. The CA key
   * stays readable by its owner only; the server key is readable by the container users, inside a folder only its
   * owner opens.
   * @throws Error when `openssl` fails.
   */
  ensure() {
    if (this.current()) {
      return;
    }
    rmSync(this.dir, { recursive: true, force: true });
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    this.writeKey(EmulatorCertificates.CA_KEY, 0o600);
    this.writeKey(EmulatorCertificates.SERVER_KEY, 0o644);
    writeFileSync(
      this.file(EmulatorCertificates.EXTENSIONS),
      EmulatorCertificates.extensions(),
    );
    this.openssl([
      'req',
      '-x509',
      '-new',
      '-key',
      this.file(EmulatorCertificates.CA_KEY),
      '-out',
      this.file(EmulatorCertificates.CA),
      '-days',
      EmulatorCertificates.DAYS,
      '-subj',
      '/CN=nt-emulator CA',
      '-addext',
      'basicConstraints=critical,CA:TRUE',
      '-addext',
      'keyUsage=critical,keyCertSign,cRLSign',
    ]);
    this.openssl([
      'req',
      '-new',
      '-key',
      this.file(EmulatorCertificates.SERVER_KEY),
      '-out',
      this.file(EmulatorCertificates.REQUEST),
      '-subj',
      '/CN=nt-emulator',
    ]);
    this.openssl([
      'x509',
      '-req',
      '-in',
      this.file(EmulatorCertificates.REQUEST),
      '-CA',
      this.file(EmulatorCertificates.CA),
      '-CAkey',
      this.file(EmulatorCertificates.CA_KEY),
      '-set_serial',
      `0x${randomBytes(16).toString('hex')}`,
      '-days',
      EmulatorCertificates.DAYS,
      '-extfile',
      this.file(EmulatorCertificates.EXTENSIONS),
      '-out',
      this.file(EmulatorCertificates.SERVER),
    ]);
    rmSync(this.file(EmulatorCertificates.REQUEST), { force: true });
  }

  /**
   * Whether the state folder holds material the data stores can serve: the CA, the server certificate and its key,
   * neither certificate expiring within `RENEW_SECONDS`, and a server certificate that names exactly the hosts and
   * addresses of `extensions()`.
   * @returns False when anything is missing, expiring or names other hosts.
   */
  current(): boolean {
    const files = [
      EmulatorCertificates.CA,
      EmulatorCertificates.SERVER,
      EmulatorCertificates.SERVER_KEY,
    ].map((name) => this.file(name));
    if (!files.every((path) => existsSync(path))) return false;
    const valid = [EmulatorCertificates.CA, EmulatorCertificates.SERVER].every(
      (name) =>
        this.runner.run('openssl', [
          'x509',
          '-checkend',
          EmulatorCertificates.RENEW_SECONDS,
          '-noout',
          '-in',
          this.file(name),
        ]).status === 0,
    );
    if (!valid) return false;
    const names = this.runner.run('openssl', [
      'x509',
      '-noout',
      '-ext',
      'subjectAltName',
      '-in',
      this.file(EmulatorCertificates.SERVER),
    ]);
    return (
      names.status === 0 &&
      EmulatorCertificates.sorted(
        EmulatorCertificates.namesIn(names.stdout),
      ) === EmulatorCertificates.sorted(EmulatorCertificates.expectedNames())
    );
  }

  /**
   * The subject alternative names `openssl x509 -ext subjectAltName` prints, as `DNS:<host>` and `IP:<address>`.
   * @param text Its output.
   * @returns The names.
   */
  static namesIn(text: string): string[] {
    return text
      .split('\n')
      .slice(1)
      .join(',')
      .split(',')
      .map((name) => name.trim().replace(/^IP Address:/, 'IP:'))
      .filter((name) => name !== '');
  }

  /**
   * The subject alternative names the server certificate must hold.
   * @returns `DNS:<host>` for each host and `IP:<address>` for each address.
   */
  static expectedNames(): string[] {
    return [
      ...EmulatorCertificates.HOSTS.map((host) => `DNS:${host}`),
      ...EmulatorCertificates.ADDRESSES.map((address) => `IP:${address}`),
    ];
  }

  /**
   * A list of names in a form that compares regardless of order.
   * @param names Names.
   * @returns The sorted names, joined.
   */
  static sorted(names: string[]): string {
    return [...names].sort().join(',');
  }

  /**
   * The X.509 extensions of the server certificate: a TLS leaf for every data store host of the emulator network and
   * for the loopback address the host tools use. It also authenticates a node as a client, because the Valkey cluster
   * bus requires a client certificate between nodes.
   * @returns The text of an `openssl -extfile`.
   */
  static extensions(): string {
    const names = EmulatorCertificates.expectedNames();
    return [
      'basicConstraints=critical,CA:FALSE',
      'keyUsage=critical,digitalSignature,keyEncipherment',
      'extendedKeyUsage=serverAuth,clientAuth',
      'subjectKeyIdentifier=hash',
      'authorityKeyIdentifier=keyid,issuer',
      `subjectAltName=${names.join(',')}`,
      '',
    ].join('\n');
  }

  /**
   * Writes a new RSA private key.
   * @param name File name in the folder.
   * @param mode File mode.
   */
  writeKey(name: string, mode: number) {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: EmulatorCertificates.KEY_BITS,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    writeFileSync(this.file(name), privateKey, { mode });
  }

  /**
   * Runs `openssl` and throws when it fails.
   * @param args Its arguments.
   */
  openssl(args: string[]) {
    const result = this.runner.run('openssl', args);
    if (result.status !== 0) {
      throw new Error(
        `openssl ${args[0]} failed\n${result.stdout}${result.stderr}`,
      );
    }
  }
}

/**
 * Proves that the data stores of the full profile refuse a connection without TLS: from inside the emulator network,
 * the PostgreSQL primary and its replica must refuse `sslmode=disable` and accept `sslmode=verify-full` with the
 * emulator CA, and every Valkey cluster node must refuse a plain `PING` and answer one over TLS. The connection with
 * TLS is the control: the same login that fails in plain text works with TLS.
 */
export class EmulatorTlsProbe {
  stack: EmulatorStack;

  static DATABASES = ['postgres', 'postgres-replica'];
  static CLUSTER = ['valkey-cluster-1', 'valkey-cluster-2', 'valkey-cluster-3'];
  static CLIENT = { postgres: 'postgres', valkey: 'valkey-cluster-1' };
  static PLAIN = 'disable';
  static VERIFIED = 'verify-full';

  /**
   * @param stack The emulator stack, in the full profile.
   */
  constructor(stack: EmulatorStack) {
    this.stack = stack;
  }

  /**
   * Runs every probe.
   * @returns One line per data store that accepted a plain connection or refused one with TLS; empty
   *   when every data store requires TLS.
   */
  problems(): string[] {
    const problems = [];
    for (const host of EmulatorTlsProbe.DATABASES) {
      if (this.database(host, EmulatorTlsProbe.PLAIN)) {
        problems.push(`${host} accepted a connection without TLS`);
      }
      if (!this.database(host, EmulatorTlsProbe.VERIFIED)) {
        problems.push(
          `${host} refused a connection with TLS and the emulator CA`,
        );
      }
    }
    for (const host of EmulatorTlsProbe.CLUSTER) {
      if (this.cache(host, [])) {
        problems.push(`${host} answered a PING without TLS`);
      }
      if (
        !this.cache(host, [
          '--tls',
          '--cacert',
          EmulatorCertificates.containerCa(),
        ])
      ) {
        problems.push(`${host} did not answer a PING over TLS`);
      }
    }
    return problems;
  }

  /**
   * Whether a PostgreSQL server accepts the master login from the primary container with an SSL mode.
   * @param host Compose service of the server.
   * @param mode `disable` or `verify-full`.
   * @returns True when `SELECT 1` ran.
   */
  database(host: string, mode: string): boolean {
    const target = [
      `host=${host}`,
      'port=5432',
      `user=${EmulatorStack.DATABASE_USER}`,
      'dbname=postgres',
      `sslmode=${mode}`,
      `sslrootcert=${EmulatorCertificates.containerCa()}`,
      'connect_timeout=5',
    ].join(' ');
    return this.stack.probe([
      'exec',
      '-T',
      EmulatorTlsProbe.CLIENT.postgres,
      'sh',
      '-c',
      `PGPASSWORD="$POSTGRES_PASSWORD" psql "${target}" -tAc "SELECT 1"`,
    ]);
  }

  /**
   * Whether a Valkey node answers `PONG` from the first cluster node with the given client options.
   * @param host Compose service of the node.
   * @param options Extra `valkey-cli` options, such as TLS.
   * @returns True when it answered `PONG`.
   */
  cache(host: string, options: string[]): boolean {
    return this.stack.probe([
      'exec',
      '-T',
      EmulatorTlsProbe.CLIENT.valkey,
      'sh',
      '-c',
      `valkey-cli ${options.join(' ')} -h ${host} -p 6379 ping | grep -qx PONG`,
    ]);
  }
}

/**
 * The one AWS endpoint of the emulator stack: an nginx configuration, generated from `endpoints.json`, that sends each
 * request to the emulator of the service whose SigV4 credential scope signed it, in the `Authorization` header or in a
 * presigned query. A path tells apart two services that sign with one name (SES and SES v2, S3 and S3 Control). An
 * unsigned request goes to the emulator of S3, which serves presigned objects and function URLs; a service the file
 * does not list goes to its fallback, so no request leaves for AWS. A virtual-hosted S3 request under
 * `localhost.localstack.cloud`, whose subdomains resolve to the loopback, is rewritten to path style, since LocalStack
 * reads the bucket from the path.
 */
export class EmulatorRouter {
  endpoints: EmulatorEndpoints;

  static SERVICE = 'aws';
  static PORT = 4566;
  static DOMAIN = 'localhost.localstack.cloud';
  static CONFIG_FILE = 'aws-router.conf';
  static TIMEOUT_SECONDS = 900;
  static SIGNING: Record<string, { name: string; path?: string }> = {
    acm: { name: 'acm' },
    apigatewayv2: { name: 'apigateway' },
    appautoscaling: { name: 'application-autoscaling' },
    budgets: { name: 'budgets' },
    cloudfront: { name: 'cloudfront' },
    cloudformation: { name: 'cloudformation' },
    cloudwatch: { name: 'monitoring' },
    ec2: { name: 'ec2' },
    ecr: { name: 'ecr' },
    ecs: { name: 'ecs' },
    efs: { name: 'elasticfilesystem' },
    elasticache: { name: 'elasticache' },
    elbv2: { name: 'elasticloadbalancing' },
    events: { name: 'events' },
    iam: { name: 'iam' },
    kms: { name: 'kms' },
    lambda: { name: 'lambda' },
    logs: { name: 'logs' },
    rds: { name: 'rds' },
    route53: { name: 'route53' },
    s3: { name: 's3' },
    s3control: { name: 's3', path: '/v20180820/' },
    secretsmanager: { name: 'secretsmanager' },
    serverlessrepo: { name: 'serverlessrepo' },
    servicediscovery: { name: 'servicediscovery' },
    ses: { name: 'ses' },
    sesv2: { name: 'ses', path: '/v2/' },
    sns: { name: 'sns' },
    sqs: { name: 'sqs' },
    ssm: { name: 'ssm' },
    sts: { name: 'sts' },
    vpclattice: { name: 'vpc-lattice' },
    wafv2: { name: 'wafv2' },
  };

  /**
   * @param endpoints Which emulator answers each service.
   */
  constructor(endpoints: EmulatorEndpoints) {
    this.endpoints = endpoints;
  }

  /**
   * The routing rules, in the order nginx tries them, each a pattern over `<signing name> <path>`: the services told
   * apart by a path, then one rule per emulator for the names it answers, then the unsigned requests. A request no
   * rule matches goes to the fallback.
   * @returns Patterns with their emulator.
   * @throws Error when a service has no signing name, or one signing name without a path goes to two emulators.
   */
  rules(): { pattern: string; emulator: string }[] {
    const byPath: { pattern: string; emulator: string }[] = [];
    const byName = new Map<string, string>();
    for (const [service, emulator] of Object.entries(
      this.endpoints.endpoints,
    )) {
      const signing = EmulatorRouter.SIGNING[service];
      if (signing === undefined) {
        throw new Error(`the aws router has no signing name for ${service}`);
      }
      if (signing.path !== undefined) {
        byPath.push({
          pattern: `^${signing.name} ${signing.path}`,
          emulator,
        });
      } else if ((byName.get(signing.name) ?? emulator) !== emulator) {
        throw new Error(
          `${signing.name} signs services of two emulators without a path to tell them apart`,
        );
      } else {
        byName.set(signing.name, emulator);
      }
    }
    const emulators = [...new Set(byName.values())].sort();
    return [
      ...byPath,
      ...emulators.map((emulator) => ({
        pattern: `^(${[...byName]
          .filter(([, target]) => target === emulator)
          .map(([name]) => name)
          .sort()
          .join('|')}) `,
        emulator,
      })),
      { pattern: '^ ', emulator: this.endpoints.emulatorOf('s3') },
    ];
  }

  /**
   * The nginx configuration of the router, a template of the nginx image that it renders into the `http` block. It
   * resolves the emulators through the DNS of the container on every request, through `NGINX_LOCAL_RESOLVERS`, which
   * the image sets, so a restarted LocalStack or Moto is reached at its new address. A request may take as long as a
   * synchronous Lambda invocation, 15 minutes.
   * @returns The configuration text.
   */
  config(): string {
    const domain = EmulatorRouter.DOMAIN.replaceAll('.', '\\.');
    const address = (emulator: string): string => {
      const { service, port } = this.endpoints.emulators[emulator];
      return `${service}:${port}`;
    };
    const rules = this.rules().map(
      ({ pattern, emulator }) => `  "~${pattern}" ${address(emulator)};`,
    );
    const virtualHost = `^s3\\|(?<bucket>[a-z0-9][a-z0-9.-]*)\\.${domain}\\|(?<rest>/(?!v20180820/).*)$`;
    return `${[
      '# Generated by backend/infra/rehearsal/emulator.ts from backend/infra/emulator/endpoints.json.',
      'resolver ${NGINX_LOCAL_RESOLVERS} valid=10s ipv6=off;',
      'map "$http_authorization $args" $aws_service {',
      '  "~*Credential=[^ ,]+/[0-9]{8}/[a-z0-9-]+/(?<header>[a-z0-9-]+)/aws4_request" $header;',
      '  "~*X-Amz-Credential=[^&]*%2F(?<query>[a-z0-9-]+)%2Faws4_request" $query;',
      '  default "";',
      '}',
      'map "$aws_service $uri" $emulator {',
      ...rules,
      `  default ${address(this.endpoints.fallback)};`,
      '}',
      'map "$aws_service|$host|$request_uri" $upstream_uri {',
      `  "~${virtualHost}" "/$bucket$rest";`,
      '  default $request_uri;',
      '}',
      'map "$aws_service|$host|$request_uri" $upstream_host {',
      `  "~${virtualHost}" "${EmulatorRouter.DOMAIN}";`,
      '  default $http_host;',
      '}',
      'server {',
      `  listen ${EmulatorRouter.PORT};`,
      '  client_max_body_size 0;',
      '  location / {',
      '    proxy_pass http://$emulator$upstream_uri;',
      '    proxy_set_header Host $upstream_host;',
      '    proxy_http_version 1.1;',
      '    proxy_request_buffering off;',
      '    proxy_buffering off;',
      `    proxy_read_timeout ${EmulatorRouter.TIMEOUT_SECONDS}s;`,
      `    proxy_send_timeout ${EmulatorRouter.TIMEOUT_SECONDS}s;`,
      '  }',
      '}',
    ].join('\n')}\n`;
  }
}

/** Variables written as POSIX shell assignments, so `eval` in a shell restores each value byte for byte. */
export class ShellAssignments {
  /**
   * One `NAME='value'` line per variable, with every single quote of a value closed, escaped and reopened.
   * @param variables Values by name.
   * @returns The lines, in the order of the variables.
   */
  static lines(variables: Record<string, string>): string[] {
    return Object.entries(variables).map(
      ([name, value]) => `${name}='${value.replaceAll("'", "'\\''")}'`,
    );
  }
}

/**
 * The emulator stack of `backend/infra/emulator`, the one local environment, under one compose project of its own,
 * in one of two profiles. The light profile, for development, tests and demos, runs the aws router, LocalStack, Moto,
 * one PostgreSQL, a standalone Valkey and OpenObserve. The full profile (`emulator.full.compose.yml` merged on top) mirrors the data
 * plane of the Terraform: a PostgreSQL primary with a streaming replica, a Valkey cluster and LocalStack running
 * Lambda functions in containers of the host engine. It starts, reports, stops and resets only that project, with Docker or Podman. The database and
 * OpenObserve passwords are generated once per state folder and kept there, with the profile last started.
 */
export class EmulatorStack {
  root: string;
  engine: ContainerEngine;
  runner: CommandRunner;
  sleeper: Sleeper;
  log: (line: string) => void;
  env: NodeJS.ProcessEnv;
  profile: string;
  stateDir: string;
  certificates: EmulatorCertificates;
  overrides: Record<string, string>;
  settings: Record<string, string>;

  static COMPOSE = 'backend/infra/emulator/emulator.compose.yml';
  static FULL_COMPOSE = 'backend/infra/emulator/emulator.full.compose.yml';
  static SETTINGS = 'backend/infra/emulator/emulator.env';
  static PROJECT = 'nt-emulator';
  static LIGHT = 'light';
  static FULL = 'full';
  static PROFILES = [EmulatorStack.LIGHT, EmulatorStack.FULL];
  static PROFILE_FILE = 'profile';
  static REGISTRY_DROP_IN = 'nt-emulator.conf';
  static PASSWORD_FILE = 'db-password';
  static OPENOBSERVE_PASSWORD_FILE = 'openobserve-password';
  static OPENOBSERVE_EMAIL = 'root@emulator.local';
  static DATABASE_USER = 'platform';
  static LAMBDA_CONTAINERS = 'nt-emulator-localstack-lambda';
  static ECS_CONTAINERS = 'nt-emulator-ecs-';
  static RUNTIME_CONTAINERS = [
    EmulatorStack.LAMBDA_CONTAINERS,
    EmulatorStack.ECS_CONTAINERS,
  ];
  static MEMORY_VARIABLES = [
    'EMULATOR_AWS_MEMORY',
    'EMULATOR_LOCALSTACK_MEMORY',
    'EMULATOR_MOTO_MEMORY',
    'EMULATOR_SERVERLESSREPO_MEMORY',
    'EMULATOR_ECR_MEMORY',
    'EMULATOR_POSTGRES_MEMORY',
    'EMULATOR_POSTGRES_REPLICA_MEMORY',
    'EMULATOR_VALKEY_MEMORY',
    'EMULATOR_VALKEY_CLUSTER_MEMORY',
    'EMULATOR_OPENOBSERVE_MEMORY',
  ];
  static UNLIMITED = '0';
  static LIGHT_PROBES: Record<string, [string, string[]]> = {
    aws: [
      'aws',
      [
        'wget',
        '-q',
        '-O',
        '/dev/null',
        'http://127.0.0.1:4566/_localstack/health',
      ],
    ],
    localstack: [
      'localstack',
      ['curl', '-fs', 'http://localhost:4566/_localstack/health'],
    ],
    moto: [
      'moto',
      ['curl', '-fs', '-o', '/dev/null', 'http://localhost:5000/moto-api/'],
    ],
    ecr: [
      'ecr',
      ['wget', '-q', '-O', '/dev/null', 'http://127.0.0.1:5000/v2/'],
    ],
    serverlessrepo: [
      'serverlessrepo',
      ['curl', '-s', '-o', '/dev/null', 'http://localhost:5100/'],
    ],
    postgres: ['postgres', ['pg_isready', '-h', '127.0.0.1', '-U', 'platform']],
    valkey: ['valkey', ['valkey-cli', 'ping']],
    openobserve: [
      'localstack',
      ['curl', '-fs', '-o', '/dev/null', 'http://openobserve:5080/healthz'],
    ],
  };
  static FULL_PROBES: Record<string, [string, string[]]> = {
    'postgres-replica': [
      'postgres-replica',
      [
        'sh',
        '-c',
        'psql -U platform -d postgres -tAc "SELECT pg_is_in_recovery()" | grep -qx t',
      ],
    ],
    'valkey-cluster': [
      'valkey-cluster-1',
      [
        'sh',
        '-c',
        `valkey-cli --tls --cacert ${EmulatorCertificates.containerCa()} cluster info | grep -q "^cluster_state:ok"`,
      ],
    ],
  };
  static PROBE_ATTEMPTS = 90;
  static PROBE_DELAY_MS = 2_000;

  /**
   * The state folder of the emulator on this host: `EMULATOR_STATE_DIR`, or `nt-emulator` under the user cache
   * folder. It is on disk, never under a memory-backed `/tmp`.
   * @param env Environment.
   * @returns Absolute path.
   */
  static stateDir(env: NodeJS.ProcessEnv): string {
    return (
      env.EMULATOR_STATE_DIR ??
      join(env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'nt-emulator')
    );
  }

  /**
   * The profile a command runs with: the one asked for, else the one last started from this state folder, else light.
   * @param requested `light`, `full` or nothing.
   * @param stateDir State folder.
   * @returns `light` or `full`.
   * @throws Error when the requested profile is unknown.
   */
  static profileFor(requested: string | undefined, stateDir: string): string {
    if (requested !== undefined) {
      if (!EmulatorStack.PROFILES.includes(requested)) {
        throw new Error(`the profile must be light or full, not ${requested}`);
      }
      return requested;
    }
    const file = join(stateDir, EmulatorStack.PROFILE_FILE);
    return existsSync(file)
      ? readFileSync(file, 'utf8').trim()
      : EmulatorStack.LIGHT;
  }

  /**
   * @param options The repository, the
   *   engine, how to run and wait, where the state is, the profile, light by default, and the TLS material of the
   *   full profile, kept in the state folder by default.
   */
  constructor(options: {
    root: string;
    engine: ContainerEngine;
    runner: CommandRunner;
    sleeper: Sleeper;
    stateDir: string;
    log: (line: string) => void;
    env: NodeJS.ProcessEnv;
    profile?: string;
    certificates?: EmulatorCertificates;
  }) {
    this.root = options.root;
    this.engine = options.engine;
    this.runner = options.runner;
    this.sleeper = options.sleeper;
    this.stateDir = options.stateDir;
    this.log = options.log;
    this.env = options.env;
    this.profile = options.profile ?? EmulatorStack.LIGHT;
    this.certificates =
      options.certificates ??
      new EmulatorCertificates({
        stateDir: this.stateDir,
        runner: this.runner,
      });
    this.overrides = {};
    this.settings = EmulatorStack.parse(
      readFileSync(join(this.root, EmulatorStack.SETTINGS), 'utf8'),
    );
  }

  /**
   * Reads `NAME=value` lines, skipping blank lines and `#` comments.
   * @param text File text.
   * @returns The values by name.
   */
  static parse(text: string): Record<string, string> {
    return Object.fromEntries(
      text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.startsWith('#'))
        .map((line) => {
          const equals = line.indexOf('=');
          return [line.slice(0, equals), line.slice(equals + 1)];
        }),
    );
  }

  /**
   * Whether this stack runs the full profile.
   * @returns True for `full`.
   */
  isFull(): boolean {
    return this.profile === EmulatorStack.FULL;
  }

  /**
   * The ports the emulators publish on the host, by emulator.
   * @returns `aws`, `localstack`, `moto`, `postgres`, `valkey`, `openobserve`, and in the full profile
   *   `postgres-replica` and `proxy`, the HTTP proxy through which the host reaches the data planes.
   */
  ports(): Record<string, string> {
    return {
      aws: this.settings.EMULATOR_AWS_PORT,
      localstack: this.settings.EMULATOR_LOCALSTACK_PORT,
      moto: this.settings.EMULATOR_MOTO_PORT,
      serverlessrepo: this.settings.EMULATOR_SERVERLESSREPO_PORT,
      ecr: this.settings.EMULATOR_ECR_PORT,
      postgres: this.settings.EMULATOR_POSTGRES_PORT,
      valkey: this.settings.EMULATOR_VALKEY_PORT,
      openobserve: this.settings.EMULATOR_OPENOBSERVE_PORT,
      ...(this.isFull()
        ? {
            'postgres-replica': this.settings.EMULATOR_POSTGRES_REPLICA_PORT,
            proxy: this.settings.EMULATOR_PROXY_PORT,
          }
        : {}),
    };
  }

  /**
   * The password of the emulator PostgreSQL, generated on first use and kept in the state folder.
   * @returns The password.
   */
  databasePassword(): string {
    return this.#generated(EmulatorStack.PASSWORD_FILE);
  }

  /**
   * The root login of the emulator OpenObserve: a fixed email and a password generated on first use, unless the
   * simulated deploy replaced them with those of the deployed secret.
   * @returns The login.
   */
  openObserveLogin(): { email: string; password: string } {
    return {
      email:
        this.overrides.EMULATOR_OPENOBSERVE_EMAIL ??
        EmulatorStack.OPENOBSERVE_EMAIL,
      password:
        this.overrides.EMULATOR_OPENOBSERVE_PASSWORD ??
        this.#generated(EmulatorStack.OPENOBSERVE_PASSWORD_FILE),
    };
  }

  /**
   * Starts the stack in its profile, records the profile and waits until every emulator answers. The full profile
   * first creates its TLS material, once per state folder.
   */
  up() {
    mkdirSync(this.stateDir, { recursive: true });
    if (this.isFull()) this.certificates.ensure();
    writeFileSync(
      this.routerConfig(),
      new EmulatorRouter(new EmulatorEndpoints(this.root)).config(),
    );
    this.trustRegistry();
    writeFileSync(
      join(this.stateDir, EmulatorStack.PROFILE_FILE),
      this.profile,
    );
    this.compose(['up', '-d']);
    for (const [name, [service, probe]] of Object.entries(this.probes())) {
      this.until(name, () => this.probe(['exec', '-T', service, ...probe]));
    }
    this.log(`${EmulatorStack.PROJECT} is up with the ${this.profile} profile`);
  }

  /**
   * Lets Podman push to and pull from the ECR registry of the emulator over plain HTTP, as Docker does for a registry
   * on the loopback, with a drop-in of its own in the registries configuration of the user. Docker needs none.
   */
  trustRegistry() {
    if (this.engine.name() !== ContainerEngine.PODMAN) return;
    const folder = join(
      this.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'),
      'containers',
      'registries.conf.d',
    );
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      join(folder, EmulatorStack.REGISTRY_DROP_IN),
      [
        '# Written by backend/infra/rehearsal/emulator.ts: the ECR registry of the emulator serves plain HTTP.',
        '[[registry]]',
        `location = "localhost:${this.settings.EMULATOR_ECR_PORT}"`,
        'insecure = true',
        '',
      ].join('\n'),
    );
  }

  /**
   * Where `up` writes the configuration of the aws router: in the state folder.
   * @returns Absolute path.
   */
  routerConfig(): string {
    return join(this.stateDir, EmulatorRouter.CONFIG_FILE);
  }

  /**
   * Stops the stack, in either profile, with the Lambda containers LocalStack left and the task containers the ECS
   * agent runs, and keeps its volumes.
   */
  down() {
    this.#removeLambdaContainers();
    this.compose(['down'], true);
  }

  /**
   * Stops the stack, in either profile, with the Lambda containers LocalStack left and the task containers the ECS
   * agent runs, and removes its volumes.
   */
  destroy() {
    this.#removeLambdaContainers();
    this.compose(['down', '-v'], true);
  }

  /** Stops the stack, removes its volumes and the state folder, and starts it again empty in its profile. */
  reset() {
    this.destroy();
    rmSync(this.stateDir, { recursive: true, force: true });
    this.up();
  }

  /**
   * Replaces one service of the stack with new settings and an empty volume, and waits until the stack answers.
   * @param target The compose service (`service`), its container name (`container`) and its named volume
   *   (`volume`), removed before it starts again.
   * @param overrides Compose variables that change.
   */
  recreate(
    target: { service: string; container: string; volume: string },
    overrides: Record<string, string>,
  ) {
    const { service, container, volume } = target;
    this.overrides = { ...this.overrides, ...overrides };
    this.compose(['stop', service]);
    for (const args of [
      ['rm', '-f', container],
      ['volume', 'rm', volume],
    ]) {
      this.runner.run(this.engine.name(), args, {
        cwd: this.root,
        env: this.composeEnvironment(),
      });
    }
    this.compose(['up', '-d', service]);
    for (const [name, [probed, probe]] of Object.entries(this.probes())) {
      this.until(name, () => this.probe(['exec', '-T', probed, ...probe]));
    }
  }

  /**
   * Whether every emulator of the profile answers, one line per emulator.
   * @returns True when all answer.
   */
  status(): boolean {
    let ready = true;
    for (const [name, [service, probe]] of Object.entries(this.probes())) {
      const answers = this.probe(['exec', '-T', service, ...probe]);
      ready &&= answers;
      this.log(`${name}: ${answers ? 'ready' : 'not answering'}`);
    }
    return ready;
  }

  /**
   * The readiness probes of the profile: the container each runs in and its command.
   * @returns Probes by emulator.
   */
  probes(): Record<string, [string, string[]]> {
    return this.isFull()
      ? { ...EmulatorStack.LIGHT_PROBES, ...EmulatorStack.FULL_PROBES }
      : EmulatorStack.LIGHT_PROBES;
  }

  /**
   * The environment compose reads: the caller's without its AWS variables, the settings file, the passwords, the
   * engine socket, the folder of the TLS material and, when the engine cannot limit memory, no limits.
   * @returns The environment.
   */
  composeEnvironment(): NodeJS.ProcessEnv {
    const unlimited = this.engine.limitsMemory()
      ? {}
      : Object.fromEntries(
          EmulatorStack.MEMORY_VARIABLES.map((name) => [
            name,
            EmulatorStack.UNLIMITED,
          ]),
        );
    const openObserve = this.openObserveLogin();
    return {
      ...Object.fromEntries(
        Object.entries(this.env).filter(([name]) => !name.startsWith('AWS_')),
      ),
      ...this.settings,
      ...unlimited,
      EMULATOR_DB_PASSWORD: this.databasePassword(),
      EMULATOR_ENGINE_SOCKET: this.engine.socket(),
      EMULATOR_TLS_DIR: this.certificates.dir,
      EMULATOR_LIMIT_MEMORY: this.engine.limitsMemory() ? '1' : '0',
      EMULATOR_ROUTER_CONFIG: this.routerConfig(),
      EMULATOR_OPENOBSERVE_EMAIL: openObserve.email,
      EMULATOR_OPENOBSERVE_PASSWORD: openObserve.password,
    };
  }

  /**
   * The compose arguments for this project and the files of its profile, followed by a command.
   * @param args Compose command and its arguments.
   * @param everyProfile Whether to name the files of every profile, so a stop reaches every service.
   * @returns Arguments of the engine CLI.
   */
  composeArgs(args: string[], everyProfile: boolean = false): string[] {
    const files =
      this.isFull() || everyProfile
        ? [EmulatorStack.COMPOSE, EmulatorStack.FULL_COMPOSE]
        : [EmulatorStack.COMPOSE];
    return [
      'compose',
      '-p',
      EmulatorStack.PROJECT,
      ...files.flatMap((file) => ['-f', join(this.root, file)]),
      ...args,
    ];
  }

  /**
   * Runs a compose command of this project and throws when it fails.
   * @param args Compose command and its arguments.
   * @param everyProfile Whether to name the files of every profile.
   * @returns Its output.
   */
  compose(args: string[], everyProfile: boolean = false): string {
    const result = this.runner.run(
      this.engine.name(),
      this.composeArgs(args, everyProfile),
      { cwd: this.root, env: this.composeEnvironment() },
    );
    if (result.status !== 0) {
      throw new Error(
        `${this.engine.name()} compose ${args.join(' ').slice(0, 160)} failed\n${result.stdout}${result.stderr}`,
      );
    }
    return result.stdout;
  }

  /**
   * Runs a compose command of this project and reports whether it exited 0.
   * @param args Compose command and its arguments.
   * @returns Whether it passed.
   */
  probe(args: string[]): boolean {
    return (
      this.runner.run(this.engine.name(), this.composeArgs(args), {
        cwd: this.root,
        env: this.composeEnvironment(),
      }).status === 0
    );
  }

  /**
   * Repeats a probe until it passes.
   * @param what What is awaited, for the error.
   * @param probe Returns true once ready.
   * @throws Error when it never passes.
   */
  until(what: string, probe: () => boolean) {
    for (
      let attempt = 0;
      attempt < EmulatorStack.PROBE_ATTEMPTS;
      attempt += 1
    ) {
      if (probe()) return;
      this.sleeper.sleep(EmulatorStack.PROBE_DELAY_MS);
    }
    throw new Error(
      `${what} did not answer after ${EmulatorStack.PROBE_ATTEMPTS} attempts`,
    );
  }

  #generated(name: string): string {
    const file = join(this.stateDir, name);
    if (!existsSync(file)) {
      mkdirSync(this.stateDir, { recursive: true });
      writeFileSync(file, randomBytes(24).toString('base64url'), {
        mode: 0o600,
      });
    }
    return readFileSync(file, 'utf8').trim();
  }

  #removeLambdaContainers() {
    const ids = EmulatorStack.RUNTIME_CONTAINERS.flatMap((prefix) => {
      const listed = this.runner.run(
        this.engine.name(),
        ['ps', '-aq', '--filter', `name=${prefix}`],
        { cwd: this.root, env: this.composeEnvironment() },
      );
      return listed.status === 0
        ? listed.stdout.split('\n').filter((id) => id.trim() !== '')
        : [];
    });
    if (ids.length > 0) {
      this.runner.run(this.engine.name(), ['rm', '-f', ...ids], {
        cwd: this.root,
        env: this.composeEnvironment(),
      });
    }
  }
}

/**
 * A copy of `backend/infra/terraform` that applies against the emulator: each stack gets the provider override of
 * `EmulatorEndpoints`, and the overrides under `backend/infra/emulator/terraform` replace, by the same relative path,
 * what no emulator serves. The repository tree is never changed.
 */
export class EmulatorTerraform {
  root: string;
  endpoints: EmulatorEndpoints;
  ports: Record<string, string>;
  drift: Record<
    string,
    {
      reason: string;
      destroy?: boolean;
      ignore?: string[];
      values?: Record<string, string>;
    }
  >;

  static SOURCE = 'backend/infra/terraform';
  static OVERRIDES = 'backend/infra/emulator/terraform';
  static DRIFT = 'backend/infra/emulator/drift.json';
  static PROVIDER_OVERRIDE = 'emulator_provider_override.tf';
  static DRIFT_OVERRIDE = 'emulator_drift_override.tf';
  static SKIPPED = ['.terraform'];
  static OUTSIDE = ['.nvmrc'];
  static TESTS = 'tests';
  static BLOCK =
    /^resource\s+"([a-z0-9_]+)"\s+"([a-z0-9_-]+)"\s*\{\n([\s\S]*?)^\}/gm;
  static IGNORED = /ignore_changes\s*=\s*\[([^\]]*)\]/;
  static ALIAS = /provider\s+"aws"\s*\{\s*alias\s*=\s*"([^"]+)"/g;
  static REMOTE_STATE = /^\s*remote_state_config\s*=/m;

  /**
   * @param options The repository,
   *   the endpoints and the published ports.
   */
  constructor(options: {
    root: string;
    endpoints: EmulatorEndpoints;
    ports: Record<string, string>;
  }) {
    this.root = options.root;
    this.endpoints = options.endpoints;
    this.ports = options.ports;
    this.drift = JSON.parse(
      readFileSync(join(this.root, EmulatorTerraform.DRIFT), 'utf8'),
    ).resources;
  }

  /**
   * Writes the tree into a work folder, replacing what was there, at the same path it has in the repository, with
   * the repository files it reads from outside itself.
   * @param workRoot Folder that stands for the repository root; `<workRoot>/backend/infra/terraform` becomes
   *   the `TF_ROOT` of the pipeline scripts.
   * @returns The stacks that got a provider override.
   */
  prepare(workRoot: string): string[] {
    const target = join(workRoot, EmulatorTerraform.SOURCE);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(workRoot, { recursive: true });
    for (const file of EmulatorTerraform.OUTSIDE) {
      cpSync(join(this.root, file), join(workRoot, file));
    }
    cpSync(join(this.root, EmulatorTerraform.SOURCE), target, {
      recursive: true,
      filter: (path) =>
        !EmulatorTerraform.SKIPPED.some((name) => path.endsWith(`/${name}`)),
    });
    const overrides = join(this.root, EmulatorTerraform.OVERRIDES);
    for (const file of EmulatorTerraform.files(overrides)) {
      cpSync(file, join(target, relative(overrides, file)));
    }
    this.writeDriftOverrides(target);
    const stacks = readdirSync(join(target, 'stacks')).sort();
    for (const stack of stacks) {
      const folder = join(target, 'stacks', stack);
      const source = readdirSync(folder)
        .filter((name) => name.endsWith('.tf'))
        .map((name) => readFileSync(join(folder, name), 'utf8'))
        .join('\n');
      writeFileSync(
        join(folder, EmulatorTerraform.PROVIDER_OVERRIDE),
        this.endpoints.terraformOverride({
          aliases: [...source.matchAll(EmulatorTerraform.ALIAS)].map(
            ([, alias]) => alias,
          ),
          ports: this.ports,
          readsRemoteState: EmulatorTerraform.REMOTE_STATE.test(source),
        }),
      );
    }
    return stacks;
  }

  /**
   * The resource types the emulator cannot delete, which a destroy has to forget from the state instead.
   * @returns Sorted types.
   */
  undeletableTypes(): string[] {
    return Object.keys(this.drift)
      .filter((type) => this.drift[type].destroy === false)
      .sort();
  }

  /**
   * Writes, in each folder of the tree that declares a resource of a type in `drift.json`, an override that sets the
   * values the type takes on the emulator and adds the attributes the emulator does not read back to the
   * `ignore_changes` of that resource, after those it declares.
   * @param target Folder of the copy.
   * @returns The override files written.
   */
  writeDriftOverrides(target: string): string[] {
    const blocks = new Map();
    for (const file of EmulatorTerraform.files(target)) {
      if (
        !file.endsWith('.tf') ||
        file.endsWith('_override.tf') ||
        file.split('/').includes(EmulatorTerraform.TESTS)
      ) {
        continue;
      }
      for (const [, type, name, body] of readFileSync(file, 'utf8').matchAll(
        EmulatorTerraform.BLOCK,
      )) {
        const drift = this.drift[type];
        if (drift === undefined || drift.destroy === false) continue;
        const declared = (EmulatorTerraform.IGNORED.exec(body)?.[1] ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== '');
        const ignored = [...new Set([...declared, ...(drift.ignore ?? [])])];
        const folder = dirname(file);
        blocks.set(folder, [
          ...(blocks.get(folder) ?? []),
          [
            `resource "${type}" "${name}" {`,
            ...Object.entries(drift.values ?? {}).map(
              ([attribute, value]) => `  ${attribute} = ${value}`,
            ),
            ...((drift.ignore ?? []).length === 0
              ? []
              : [
                  '  lifecycle {',
                  `    ignore_changes = [${ignored.join(', ')}]`,
                  '  }',
                ]),
            '}',
          ].join('\n'),
        ]);
      }
    }
    return [...blocks].map(([folder, resources]) => {
      const file = join(folder, EmulatorTerraform.DRIFT_OVERRIDE);
      writeFileSync(
        file,
        `${['# Generated by backend/infra/rehearsal/emulator.ts from backend/infra/emulator/drift.json, for the emulator only.', ...resources].join('\n\n')}\n`,
      );
      return file;
    });
  }

  /**
   * Every file under a folder.
   * @param folder Folder.
   * @returns Absolute paths, sorted.
   */
  static files(folder: string): string[] {
    return readdirSync(folder, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort();
  }
}

/**
 * The coverage list of the simulated deploy (`backend/infra/emulator/coverage.json`): every resource type the
 * Terraform stacks and modules declare, as `emulated` (applied in an emulator that also serves it at run time),
 * `api` (applied and read back at API level only, with nothing running behind it) or `skipped` (not applied, with
 * the reason and the override under `backend/infra/emulator/terraform` that removes it, as `override`).
 */
export class EmulatorCoverage {
  root: string;
  entries: Record<
    string,
    { coverage: string; reason: string; override?: string }
  >;

  static FILE = 'backend/infra/emulator/coverage.json';
  static CATEGORIES = ['emulated', 'api', 'skipped'];
  static SKIPPED = 'skipped';
  static EMULATED = 'emulated';
  static RESOURCE = /^\s*resource\s+"([a-z0-9_]+)"\s+"([a-z0-9_-]+)"/gm;
  static FOLDERS = ['stacks', 'modules'];
  static TESTS = 'tests';

  /**
   * @param root Repository root.
   */
  constructor(root: string) {
    this.root = root;
    this.entries = JSON.parse(
      readFileSync(join(root, EmulatorCoverage.FILE), 'utf8'),
    ).resources;
  }

  /**
   * The resource types the Terraform declares outside its tests.
   * @returns Sorted, without repeats.
   */
  declaredTypes(): string[] {
    const source = join(this.root, EmulatorTerraform.SOURCE);
    const types = new Set<string>();
    for (const folder of EmulatorCoverage.FOLDERS) {
      for (const file of EmulatorTerraform.files(join(source, folder))) {
        if (
          !file.endsWith('.tf') ||
          file.split('/').includes(EmulatorCoverage.TESTS)
        ) {
          continue;
        }
        for (const [, type] of readFileSync(file, 'utf8').matchAll(
          EmulatorCoverage.RESOURCE,
        )) {
          types.add(type);
        }
      }
    }
    return [...types].sort();
  }

  /**
   * What is wrong with the list: a declared type in no category, a listed type no stack declares, an unknown
   * category, an entry without a reason, and a skipped type whose override file does not exist.
   * @returns One line per problem; empty when the list is complete.
   */
  problems(): string[] {
    const declared = this.declaredTypes();
    const overrides = join(this.root, EmulatorTerraform.OVERRIDES);
    return [
      ...declared
        .filter((type) => this.entries[type] === undefined)
        .map((type) => `${type} is in no category`),
      ...Object.keys(this.entries)
        .filter((type) => !declared.includes(type))
        .map((type) => `${type} is listed but no stack or module declares it`),
      ...Object.entries(this.entries).flatMap(([type, entry]) => [
        ...(EmulatorCoverage.CATEGORIES.includes(entry.coverage)
          ? []
          : [`${type} has the unknown category ${entry.coverage}`]),
        ...(typeof entry.reason === 'string' && entry.reason !== ''
          ? []
          : [`${type} has no reason`]),
        ...(entry.coverage === EmulatorCoverage.SKIPPED &&
        (typeof entry.override !== 'string' ||
          !existsSync(join(overrides, entry.override)))
          ? [`${type} is skipped without an emulator override that removes it`]
          : []),
      ]),
    ];
  }

  /**
   * The types of one category.
   * @param category One of `CATEGORIES`.
   * @returns Sorted types.
   */
  typesIn(category: string): string[] {
    return Object.keys(this.entries)
      .filter((type) => this.entries[type].coverage === category)
      .sort();
  }

  /**
   * The types marked `emulated` that no applied state holds: the list claims the emulator serves them at run time,
   * which nothing proves until a stack applies one.
   * @param applied Resource types in the states of the applied stacks.
   * @returns The missing types, sorted.
   */
  emulatedMissingFrom(applied: Set<string>): string[] {
    return this.typesIn(EmulatorCoverage.EMULATED).filter(
      (type) => !applied.has(type),
    );
  }
}
