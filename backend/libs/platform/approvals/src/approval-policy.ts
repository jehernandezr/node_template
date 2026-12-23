import { ApprovalError } from './errors/approval-error.ts';

/**
 * A tier of an action: from `fromAmountMinor` up, it needs `approvals` distinct approvers who hold `permission`. Zero
 * approvals lets the action run at once.
 */
export interface ApprovalRule {
  readonly action: string;
  readonly fromAmountMinor: number;
  readonly approvals: number;
  readonly permission: string;
}

/** What a request needs before its action runs. */
export interface ApprovalRequirement {
  readonly approvals: number;
  readonly permission: string;
}

/** The tiers of each action, which give the limits of each role through the permissions they hold. */
export class ApprovalPolicy {
  private readonly rules: readonly ApprovalRule[];

  /**
   * @param rules Tiers of every action; each action needs one starting at 0.
   */
  constructor(rules: readonly ApprovalRule[]) {
    for (const rule of rules) {
      if (
        !Number.isInteger(rule.approvals) ||
        rule.approvals < 0 ||
        rule.fromAmountMinor < 0
      ) {
        throw new Error(
          `approval rule of ${rule.action} needs whole non-negative approvals and amount`,
        );
      }
    }
    const actions = new Set(rules.map((rule) => rule.action));
    for (const action of actions) {
      if (
        !rules.some(
          (rule) => rule.action === action && rule.fromAmountMinor === 0,
        )
      ) {
        throw new Error(`approval rules of ${action} need a tier from 0`);
      }
    }
    this.rules = [...rules].sort(
      (a, b) => a.fromAmountMinor - b.fromAmountMinor,
    );
  }

  /**
   * The highest tier of an action the amount reaches.
   * @param action The action.
   * @param amountMinor Its amount, or `null` when it has none, which is the first tier.
   * @returns What the request needs.
   * @throws ApprovalError `UNKNOWN_ACTION` when the policy has no rule for it.
   */
  requirementFor(
    action: string,
    amountMinor: number | null,
  ): ApprovalRequirement {
    const tiers = this.rules.filter(
      (rule) =>
        rule.action === action && rule.fromAmountMinor <= (amountMinor ?? 0),
    );
    const tier = tiers[tiers.length - 1];
    if (tier === undefined) {
      throw ApprovalError.unknownAction(action);
    }
    return { approvals: tier.approvals, permission: tier.permission };
  }
}
