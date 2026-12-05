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

/** One changed address of a plan with its actions. */
export type PlanChange = { address: string; actions: string[] };

/** The parsed output of `terraform show -json <plan file>`, as far as its resource changes go. */
export type TerraformPlan = {
  resource_changes?: { address: string; change?: { actions?: string[] } }[];
};

/** The changes document toJSON writes next to each saved plan. */
export type PlanChangesDocument = { changes?: PlanChange[] };

/**
 * The addresses one saved Terraform plan changes, read from `terraform show -json <plan>`, and the check that a deploy
 * plan destroys or replaces only what the preview of the same stack listed (ADR 0043).
 */
export class PlanChanges {
  #changes: PlanChange[];

  /**
   * @param changes Changed addresses with their actions.
   */
  constructor(changes: PlanChange[]) {
    this.#changes = changes;
  }

  /**
   * Reads the resource changes of a plan.
   * @param plan Parsed output of `terraform show -json <plan file>`.
   * @returns The addresses whose actions are not only no-op or read.
   */
  static fromPlan(plan: TerraformPlan): PlanChanges {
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
   * @param document Parsed changes document.
   * @returns The same changes.
   */
  static fromJSON(document: PlanChangesDocument): PlanChanges {
    return new PlanChanges(document.changes ?? []);
  }

  /**
   * The changed addresses with their actions.
   * @returns A copy, sorted by address.
   */
  get changes(): PlanChange[] {
    return this.#changes.map((change) => ({
      address: change.address,
      actions: [...change.actions],
    }));
  }

  /**
   * Addresses the plan destroys, alone or as part of a replacement.
   * @returns Sorted addresses.
   */
  destroyed(): string[] {
    return this.#changes
      .filter((change) => change.actions.includes(PlanAction.delete))
      .map((change) => change.address);
  }

  /**
   * Addresses this plan destroys or replaces that the preview did not list as destroyed or replaced.
   * @param preview Changes of the preview plan of the same stack.
   * @returns The unlisted addresses; empty when the plan may be applied.
   */
  unlistedDestroys(preview: PlanChanges): string[] {
    const listed = new Set(preview.destroyed());
    return this.destroyed().filter((address) => !listed.has(address));
  }

  /**
   * The document stored next to each saved plan and in the preview artifact.
   * @returns The changes.
   */
  toJSON(): { changes: PlanChange[] } {
    return { changes: this.changes };
  }

  /**
   * A Markdown section for the job summary.
   * @param label Name of the planned stack.
   * @returns A heading and one line per changed address, or a line saying there is no change.
   */
  markdown(label: string): string {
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
