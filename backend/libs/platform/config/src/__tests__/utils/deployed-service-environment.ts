import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ConfigEnv } from '../../config-env.ts';
import { DeployEnvironment } from '../../enums/deploy-environment.enum.ts';

/**
 * The environment Terraform gives a service in a deployed environment: the `environment_variables`, the
 * `generated_secrets` and the `secrets` of its `service-base` values, plus `DEPLOY_ENVIRONMENT`, `SERVICE_NAME`, the
 * region keys and `WEB_ORIGINS` as the stack sets them from `common.tfvars`, and the `INTERNAL_API_*` keys it builds
 * from `topology.json`. A secret takes the sample value the test gives for it. A service config test parses the
 * result, so a provider or a variable its environment rejects fails the test before it fails a deploy.
 */
export class DeployedServiceEnvironment {
  /** The environments with service values in Terraform. */
  static readonly ENVIRONMENTS: readonly DeployEnvironment[] = [
    DeployEnvironment.Dev,
    DeployEnvironment.Staging,
    DeployEnvironment.Prod,
  ];

  private static readonly TERRAFORM_ROOT = join(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
    'infra',
    'terraform',
  );
  private static readonly IDENTITY = 'identity';
  private static readonly SERVICE_NAME = /^service_name\s*=\s*"([^"]+)"/m;
  private static readonly MAIN_REGION = /^main_region\s*=\s*"([^"]+)"/m;
  private static readonly NAME_PREFIX = /^name_prefix\s*=\s*"([^"]+)"/m;
  private static readonly REGIONS = /^regions\s*=\s*\{\n([\s\S]*?)^\}/m;
  private static readonly REGION =
    /^\s*([a-z][a-z0-9-]*)\s*=\s*\{\s*aws_region\s*=\s*"[^"]*",\s*api_base_url\s*=\s*"([^"]*)",\s*issuer\s*=\s*"([^"]*)"\s*\}\s*$/;
  private static readonly VARIABLES =
    /^environment_variables\s*=\s*\{\n([\s\S]*?)^\}/m;
  private static readonly SECRETS = /^secrets\s*=\s*\{(?:\}|\n([\s\S]*?)^\})/m;
  private static readonly GENERATED_SECRETS =
    /^generated_secrets\s*=\s*\[([\s\S]*?)\]/m;
  private static readonly WEB_ORIGINS = /^web_origins\s*=\s*\[([^\]]*)\]/m;
  private static readonly QUOTED = /"([^"]*)"/g;
  private static readonly SECRET = /^\s*"?([A-Z][A-Z0-9_]*)"?\s*=/;
  private static readonly HEREDOC =
    /^(\s*[A-Z][A-Z0-9_]*\s*=\s*)<<(-?)([A-Z]+)\n([\s\S]*?)\n\s*\3\s*$/gm;
  private static readonly ASSIGNMENT =
    /^\s*([A-Z][A-Z0-9_]*)\s*=\s*("(?:[^"\\]|\\.)*")\s*$/;

  /**
   * Reads the environment of a service from its `service-base` values.
   * @param folder Folder of the service under `environments/<environment>/services`.
   * @param environment Deployed environment.
   * @param samples Valid values for the variables the service receives as secrets.
   * @returns The variables and secrets, with `DEPLOY_ENVIRONMENT`, `SERVICE_NAME`, the region keys and the internal API keys.
   * @throws Error if the values have no `service_name`, a variable is not a quoted string, a secret has no sample or
   * `common.tfvars` has no main region.
   */
  static of(
    folder: string,
    environment: DeployEnvironment,
    samples: ConfigEnv,
  ): ConfigEnv {
    const service = DeployedServiceEnvironment.parse(
      DeployedServiceEnvironment.read(folder, environment),
      environment,
      samples,
    );
    const common = DeployedServiceEnvironment.readCommon(environment);
    return {
      ...service,
      ...DeployedServiceEnvironment.regions(
        common,
        service['SERVICE_NAME'] ?? '',
      ),
      ...DeployedServiceEnvironment.internalApi(
        common,
        DeployedServiceEnvironment.readTopology(),
        folder,
      ),
    };
  }

  /**
   * The internal API keys `service-base` builds: SigV4 through VPC Lattice, the caller roles named by the
   * `name_prefix` of `common.tfvars`, the callers and the base URLs of the callees in `topology.json`.
   * @param common Text of an environment's `common.tfvars`.
   * @param topology Text of `topology.json`.
   * @param service Service name as the topology gives it, the folder under `services`.
   * @returns The `INTERNAL_API_*` keys, with a sample Lattice URL per callee.
   * @throws Error if `name_prefix` is missing.
   */
  static internalApi(
    common: string,
    topology: string,
    service: string,
  ): ConfigEnv {
    const prefix = DeployedServiceEnvironment.NAME_PREFIX.exec(common)?.[1];
    if (prefix === undefined) {
      throw new Error('common.tfvars has no name_prefix');
    }
    const callees =
      (JSON.parse(topology) as { callees?: Record<string, string[]> })
        .callees ?? {};
    return {
      INTERNAL_API_AUTH: 'iam',
      INTERNAL_API_SIGNER: 'sigv4',
      INTERNAL_API_SIGV4_SERVICE: 'vpc-lattice-svcs',
      INTERNAL_API_ROLE_PREFIX: prefix,
      INTERNAL_API_CALLERS: Object.keys(callees)
        .filter((caller) => callees[caller]?.includes(service))
        .sort()
        .join(','),
      INTERNAL_API_BASE_URLS: JSON.stringify(
        Object.fromEntries(
          (callees[service] ?? []).map((callee) => [
            callee,
            `https://${prefix}-${callee}.vpc-lattice-svcs.example.test`,
          ]),
        ),
      ),
    };
  }

  /**
   * The keys `service-base` builds from `common.tfvars` for a service of the main region: `REGIONS`,
   * `SERVICE_REGION`, `AUTH_ISSUER`, `AUTH_JWKS_URL` and `WEB_ORIGINS`, plus `IDENTITY_REGION` and `IDENTITY_ISSUER`
   * for identity.
   * @param common Text of an environment's `common.tfvars`.
   * @param serviceName Service name, as `service_name` gives it.
   * @returns The region keys.
   * @throws Error if `main_region` is missing or is not a key of `regions`.
   */
  static regions(common: string, serviceName: string): ConfigEnv {
    const main = DeployedServiceEnvironment.MAIN_REGION.exec(common)?.[1];
    const block = DeployedServiceEnvironment.REGIONS.exec(common)?.[1] ?? '';
    const regions = DeployedServiceEnvironment.lines(block)
      .map((line) => {
        const region = DeployedServiceEnvironment.REGION.exec(line);
        if (region === null) {
          throw new Error(`Not a region entry: ${line.trim()}`);
        }
        return {
          code: region[1] ?? '',
          apiBaseUrl: region[2] ?? '',
          issuer: region[3] ?? '',
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code));
    const served = regions.find((region) => region.code === main);
    if (served === undefined) {
      throw new Error('main_region is not a key of regions');
    }
    const webOrigins = DeployedServiceEnvironment.quoted(
      DeployedServiceEnvironment.WEB_ORIGINS.exec(common)?.[1] ?? '',
    );
    return {
      REGIONS: JSON.stringify(regions),
      SERVICE_REGION: served.code,
      AUTH_ISSUER: served.issuer,
      AUTH_JWKS_URL: `${served.issuer}/v1/auth/jwks`,
      ...(webOrigins.length === 0 ? {} : { WEB_ORIGINS: webOrigins.join(',') }),
      ...(serviceName === DeployedServiceEnvironment.IDENTITY
        ? { IDENTITY_REGION: served.code, IDENTITY_ISSUER: served.issuer }
        : {}),
    };
  }

  /**
   * Builds the environment from the text of `service-base` values.
   * @param values Text of a `service-base` terraform.tfvars.
   * @param environment Deployed environment.
   * @param samples Valid values for the variables the values deliver as secrets.
   * @returns The variables and secrets, with `DEPLOY_ENVIRONMENT` and `SERVICE_NAME`.
   * @throws Error if the values have no `service_name`, a variable is not a quoted string or a secret has no sample.
   */
  static parse(
    values: string,
    environment: DeployEnvironment,
    samples: ConfigEnv,
  ): ConfigEnv {
    const serviceName =
      DeployedServiceEnvironment.SERVICE_NAME.exec(values)?.[1];
    if (serviceName === undefined) {
      throw new Error(`The ${environment} values have no service_name`);
    }
    return {
      ...DeployedServiceEnvironment.variables(values),
      ...DeployedServiceEnvironment.secrets(values, samples),
      DEPLOY_ENVIRONMENT: environment,
      SERVICE_NAME: serviceName,
    };
  }

  private static read(folder: string, environment: DeployEnvironment): string {
    return readFileSync(
      join(
        DeployedServiceEnvironment.TERRAFORM_ROOT,
        'environments',
        environment,
        'services',
        folder,
        'base',
        'terraform.tfvars',
      ),
      'utf8',
    );
  }

  private static readTopology(): string {
    return readFileSync(
      join(DeployedServiceEnvironment.TERRAFORM_ROOT, 'topology.json'),
      'utf8',
    );
  }

  private static readCommon(environment: DeployEnvironment): string {
    return readFileSync(
      join(
        DeployedServiceEnvironment.TERRAFORM_ROOT,
        'environments',
        environment,
        'common.tfvars',
      ),
      'utf8',
    );
  }

  private static secrets(values: string, samples: ConfigEnv): ConfigEnv {
    const block = DeployedServiceEnvironment.SECRETS.exec(values)?.[1] ?? '';
    const names = [
      ...DeployedServiceEnvironment.quoted(
        DeployedServiceEnvironment.GENERATED_SECRETS.exec(values)?.[1] ?? '',
      ),
      ...DeployedServiceEnvironment.lines(block).map((line) => {
        const name = DeployedServiceEnvironment.SECRET.exec(line)?.[1];
        if (name === undefined) {
          throw new Error(`Not a secret variable: ${line.trim()}`);
        }
        return name;
      }),
    ];
    return Object.fromEntries(
      names.map((name) => {
        const sample = samples[name];
        if (sample === undefined) {
          throw new Error(`The secret ${name} has no sample value`);
        }
        return [name, sample];
      }),
    );
  }

  private static quoted(text: string): string[] {
    return [...text.matchAll(DeployedServiceEnvironment.QUOTED)].map(
      (match) => match[1] ?? '',
    );
  }

  private static lines(block: string): string[] {
    return block
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.trim().startsWith('#'));
  }

  private static inlineHeredocs(block: string): string {
    return block.replace(
      DeployedServiceEnvironment.HEREDOC,
      (_, assignment: string, indented: string, _end: string, body: string) => {
        const lines = body.split('\n');
        const indent =
          indented === '-'
            ? Math.min(
                ...lines
                  .filter((line) => line.trim() !== '')
                  .map((line) => line.length - line.trimStart().length),
              )
            : 0;
        const text = lines.map((line) => line.slice(indent)).join('\n');
        return `${assignment}${JSON.stringify(`${text}\n`)}`;
      },
    );
  }

  private static variables(values: string): ConfigEnv {
    const block = DeployedServiceEnvironment.inlineHeredocs(
      DeployedServiceEnvironment.VARIABLES.exec(values)?.[1] ?? '',
    );
    return Object.fromEntries(
      DeployedServiceEnvironment.lines(block).map((line) => {
        const assignment = DeployedServiceEnvironment.ASSIGNMENT.exec(line);
        if (assignment === null) {
          throw new Error(`Not a quoted environment variable: ${line.trim()}`);
        }
        return [assignment[1], JSON.parse(assignment[2] ?? '""') as string];
      }),
    );
  }
}
