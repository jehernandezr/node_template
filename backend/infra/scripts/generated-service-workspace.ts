import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { ServiceName } from './service-name.ts';

const ENVIRONMENT = 'dev';
const PRIORITY_STEP = 10;
const SKIPPED = Object.freeze(['.terraform', '.environment-generated']);
const TREE = Object.freeze(['backend', 'infra', 'terraform']);
const REPOSITORY_FILES = Object.freeze(['.nvmrc']);
const COPIES = 'tmp';

/**
 * A throwaway copy of the Terraform tree where a service, with the values the service generator renders for it, sits next to the real values of the dev environment and is registered the way the generator's shared lines ask: a listener priority above every other one, its databases and Valkey user in the data stack, and its VPC Lattice service in the platform stack. tf-validate plans its two service stacks there, so a generated service that would not plan fails the validation. The copy lives in the repository's gitignored tmp/ folder, not in the system temporary folder, because terraform init fills it with providers.
 */
export class GeneratedServiceWorkspace {
  #terraformRoot;
  #valuesDir;
  #service;
  #copyRoot: string | undefined;

  /**
   * @param terraformRoot Root of the Terraform tree (backend/infra/terraform).
   * @param valuesDir Folder with the generated terraform.tfvars and backend.tfvars, and base/ with those of service-base.
   */
  constructor(terraformRoot: string, valuesDir: string) {
    this.#terraformRoot = terraformRoot;
    this.#valuesDir = valuesDir;
    this.#service = new ServiceName(basename(valuesDir));
  }

  /**
   * The environment the copy places the service in.
   * @returns dev, the only environment the generator writes values for.
   */
  get environment(): string {
    return ENVIRONMENT;
  }

  /**
   * The service folder under environments/dev/services.
   * @returns The kebab-case name of the service.
   */
  get service(): string {
    return this.#service.folder;
  }

  /**
   * The folder that holds the copies: tmp/ at the root of the repository.
   * @returns Absolute path of the folder.
   */
  get copiesDir(): string {
    return join(this.#repository, COPIES);
  }

  /**
   * Builds the copy under the repository's tmp/ folder, at the same depth as in the repository and with the repository files the modules read (.nvmrc).
   * @returns Root of the copied Terraform tree.
   */
  create(): string {
    mkdirSync(this.copiesDir, { recursive: true });
    const copyRoot = mkdtempSync(join(this.copiesDir, 'generated-service-'));
    this.#copyRoot = copyRoot;
    const root = join(copyRoot, ...TREE);
    const repository = this.#repository;
    for (const file of REPOSITORY_FILES) {
      cpSync(join(repository, file), join(copyRoot, file));
    }
    const copy = (path: string): void =>
      cpSync(join(this.#terraformRoot, path), join(root, path), {
        recursive: true,
        filter: (source) => !SKIPPED.includes(basename(source)),
      });
    for (const path of [
      'stacks/service-base',
      'stacks/service',
      'modules',
      'topology.json',
      'database-config.json',
    ]) {
      copy(path);
    }
    const environment = join('environments', ENVIRONMENT);
    for (const path of ['common.tfvars', 'network', 'platform', 'messaging']) {
      copy(join(environment, path));
    }
    cpSync(
      this.#valuesDir,
      join(root, environment, 'services', this.#service.folder),
      { recursive: true },
    );
    this.#registerListenerPriority(root);
    this.#registerData(join(root, environment, 'data'));
    this.#registerPlatform(join(root, environment, 'platform'));
    return root;
  }

  /**
   * Deletes the copy, if it exists.
   */
  remove(): void {
    if (this.#copyRoot !== undefined) {
      rmSync(this.#copyRoot, { recursive: true, force: true });
      this.#copyRoot = undefined;
    }
  }

  get #repository(): string {
    return join(this.#terraformRoot, ...TREE.map(() => '..'));
  }

  #registerListenerPriority(root: string): void {
    const file = 'listener-priorities.json';
    const priorities: Record<string, number> = JSON.parse(
      readFileSync(join(this.#terraformRoot, file), 'utf8'),
    );
    const highest = Math.max(0, ...Object.values(priorities));
    priorities[this.#service.terraform] = highest + PRIORITY_STEP;
    writeFileSync(join(root, file), JSON.stringify(priorities));
  }

  #registerPlatform(platformDir: string): void {
    const file = join(platformDir, 'terraform.tfvars');
    const values = readFileSync(file, 'utf8');
    const services = /^services\s*=\s*\[([^\]]*)\]/m;
    const listed = [
      ...(services.exec(values)?.[1] ?? '').matchAll(/"([^"]+)"/g),
    ]
      .map(([, service]) => service)
      .concat(this.#service.folder);
    writeFileSync(
      file,
      values.replace(
        services,
        `services = [${listed.map((service) => `"${service}"`).join(', ')}]`,
      ),
    );
  }

  #registerData(dataDir: string): void {
    const name = this.#service.terraform;
    cpSync(
      join(this.#terraformRoot, 'environments', ENVIRONMENT, 'data'),
      dataDir,
      { recursive: true },
    );
    writeFileSync(
      join(dataDir, 'terraform.tfvars'),
      [
        `db_services = {\n  ${name} = { shards = 2 }\n}`,
        `valkey_services = ["${name}"]`,
        '',
      ].join('\n'),
    );
  }
}
