/**
 * Shared stacks a pull request may plan against dev. edge is never one: its state holds X-Origin-Verify, which the
 * pull request plan role may not read (ADR 0043).
 */
export const PrPlanStack = Object.freeze({
  global: 'global',
  network: 'network',
  platform: 'platform',
  data: 'data',
  messaging: 'messaging',
});

const SERVICE_BASE = 'service-base';
const TERRAFORM = 'backend/infra/terraform/';
const ENVIRONMENT = `${TERRAFORM}environments/dev/`;

/**
 * The stacks a pull request plans against dev, from the files it changes: a shared stack whose code or dev values
 * change, every one of them when a module, the common values or the topology change, and the service-base stack of
 * each service whose base values change (every service-base when its code changes). Service stacks need the
 * artifacts of the commit, so the preview after the merge plans them.
 */
export class PrPlanScope {
  #services;

  /**
   * @param {string[]} services The service folders of the dev environment.
   */
  constructor(services) {
    this.#services = [...services].sort();
  }

  /**
   * The deploy-aws.sh targets to plan, in deploy order.
   * @param {string[]} files Paths the pull request changes, from the repository root.
   * @returns {string[][]} Each target as its arguments: [stack] or ['service-base', service].
   */
  targets(files) {
    const stacks = new Set();
    const bases = new Set();
    const everything = () => {
      for (const stack of Object.values(PrPlanStack)) stacks.add(stack);
      for (const service of this.#services) bases.add(service);
    };
    for (const file of files) {
      if (
        file.startsWith(`${TERRAFORM}modules/`) ||
        file === `${ENVIRONMENT}common.tfvars` ||
        file === `${TERRAFORM}topology.json`
      ) {
        everything();
        continue;
      }
      const stack =
        /^backend\/infra\/terraform\/(?:stacks|environments\/dev)\/([^/]+)\//.exec(
          file,
        )?.[1];
      if (stack !== undefined && Object.hasOwn(PrPlanStack, stack)) {
        stacks.add(stack);
      } else if (stack === SERVICE_BASE) {
        for (const service of this.#services) bases.add(service);
      }
      const base =
        /^backend\/infra\/terraform\/environments\/dev\/services\/([^/]+)\/base\//.exec(
          file,
        )?.[1];
      if (base !== undefined && this.#services.includes(base)) bases.add(base);
    }
    return [
      ...Object.values(PrPlanStack)
        .filter((stack) => stacks.has(stack))
        .map((stack) => [stack]),
      ...this.#services
        .filter((service) => bases.has(service))
        .map((service) => [SERVICE_BASE, service]),
    ];
  }
}
