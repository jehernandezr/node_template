/**
 * Terraform plan actions that change something; `no-op` and `read` are left out.
 */
export const PlanAction = Object.freeze({
  create: 'create',
  update: 'update',
  delete: 'delete',
  noOp: 'no-op',
  read: 'read',
});

/**
 * The addresses one saved Terraform plan changes, read from `terraform show -json <plan>`, and the check that a deploy
 * plan destroys or replaces only what the preview of the same stack listed (ADR 0043).
 */
export class PlanChanges {
  #changes;

  /**
   * @param {{ address: string, actions: string[] }[]} changes Changed addresses with their actions.
   */
  constructor(changes) {
    this.#changes = changes;
  }

  /**
   * Reads the resource changes of a plan.
   * @param {object} plan Parsed output of `terraform show -json <plan file>`.
   * @returns {PlanChanges} The addresses whose actions are not only no-op or read.
   */
  static fromPlan(plan) {
    const changes = (plan.resource_changes ?? [])
      .map((change) => ({
        address: change.address,
        actions: [...(change.change?.actions ?? [])],
      }))
      .filter(
        (change) =>
          !change.actions.every(
            (action) =>
              action === PlanAction.noOp || action === PlanAction.read,
          ),
      )
      .sort((a, b) => a.address.localeCompare(b.address));
    return new PlanChanges(changes);
  }

  /**
   * Reads a changes document written by toJSON.
   * @param {object} document Parsed changes document.
   * @returns {PlanChanges} The same changes.
   */
  static fromJSON(document) {
    return new PlanChanges(document.changes ?? []);
  }

  /**
   * The changed addresses with their actions.
   * @returns {{ address: string, actions: string[] }[]} A copy, sorted by address.
   */
  get changes() {
    return this.#changes.map((change) => ({
      address: change.address,
      actions: [...change.actions],
    }));
  }

  /**
   * Addresses the plan destroys, alone or as part of a replacement.
   * @returns {string[]} Sorted addresses.
   */
  destroyed() {
    return this.#changes
      .filter((change) => change.actions.includes(PlanAction.delete))
      .map((change) => change.address);
  }

  /**
   * Addresses this plan destroys or replaces that the preview did not list as destroyed or replaced.
   * @param {PlanChanges} preview Changes of the preview plan of the same stack.
   * @returns {string[]} The unlisted addresses; empty when the plan may be applied.
   */
  unlistedDestroys(preview) {
    const listed = new Set(preview.destroyed());
    return this.destroyed().filter((address) => !listed.has(address));
  }

  /**
   * The document stored next to each saved plan and in the preview artifact.
   * @returns {{ changes: { address: string, actions: string[] }[] }} The changes.
   */
  toJSON() {
    return { changes: this.changes };
  }

  /**
   * A Markdown section for the job summary.
   * @param {string} label Name of the planned stack.
   * @returns {string} A heading and one line per changed address, or a line saying there is no change.
   */
  markdown(label) {
    const lines = [`### ${label}`, ''];
    if (this.#changes.length === 0) {
      lines.push('No changes.');
    } else {
      for (const change of this.#changes) {
        lines.push(`- \`${change.address}\`: ${change.actions.join(', ')}`);
      }
    }
    return `${lines.join('\n')}\n`;
  }
}
