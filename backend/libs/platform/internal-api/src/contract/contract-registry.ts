import { Compensation, type CallDefinition } from '@contracts/platform';
import { InternalApiError } from '../errors/internal-api-error.js';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.js';
import type {
  ContractRegistryCollaborators,
  ContractRegistryOptions,
} from './contract-registry-options.js';
import type { JsonSafetyChecker } from './json-safety-checker.js';
import type { CallResolver } from './call-resolver.js';
import type { RegisteredContract } from './registered-contract.js';
import type { RegistryIssue } from './registry-issue.js';
import { RegistryIssueCode } from './registry-issue-code.enum.js';

/** Catalog of the calls a service publishes. */
export class ContractRegistry {
  private static readonly DEFAULT_MAX_CALL_BUDGET_MS = 25_000;

  private readonly entries: RegisteredContract[] = [];
  private readonly byId = new Map<string, RegisteredContract>();
  private readonly maxCallBudgetMs: number;
  private readonly resolver: CallResolver;
  private readonly jsonSafety: JsonSafetyChecker;

  /**
   * @param collaborators The descriptor resolver and the JSON-safety checker.
   * @param options The cap of the default call budget.
   */
  constructor(
    collaborators: ContractRegistryCollaborators,
    options: ContractRegistryOptions = {},
  ) {
    this.maxCallBudgetMs =
      options.maxCallBudgetMs ?? ContractRegistry.DEFAULT_MAX_CALL_BUDGET_MS;
    this.resolver = collaborators.resolver;
    this.jsonSafety = collaborators.jsonSafety;
  }

  /**
   * Registers calls from their `defineCall` descriptor.
   * Duplicates are accepted here and reported by `validate()`.
   * @param definitions Call descriptors.
   * @throws InternalApiError `InvalidCall` for any other value and
   *   `NonJsonSafeSchema` for schemas that do not survive JSON transport.
   */
  register(...definitions: CallDefinition[]): void {
    for (const definition of definitions) {
      const descriptor = this.resolver.resolve(definition);
      this.jsonSafety.assertSafe(descriptor, descriptor.id);

      const entry: RegisteredContract = {
        id: descriptor.id,
        metadata: descriptor.metadata,
        contract: { input: descriptor.input, output: descriptor.output },
        descriptor,
      };
      this.entries.push(entry);
      if (!this.byId.has(entry.id)) {
        this.byId.set(entry.id, entry);
      }
    }
  }

  /**
   * Checks ids, compensation targets and budgets. Returns an empty array if valid.
   * @returns The issues.
   */
  validate(): RegistryIssue[] {
    const issues: RegistryIssue[] = [];
    const seen = new Set<string>();
    const reportedDuplicates = new Set<string>();

    for (const { id } of this.entries) {
      if (seen.has(id) && !reportedDuplicates.has(id)) {
        reportedDuplicates.add(id);
        issues.push({
          code: RegistryIssueCode.DuplicateId,
          callId: id,
          message: `Call id "${id}" is registered more than once`,
        });
      }
      seen.add(id);
    }

    for (const { id, metadata } of this.entries) {
      const { compensatedBy, mutating } = metadata;

      if (compensatedBy === undefined) {
        if (mutating) {
          issues.push({
            code: RegistryIssueCode.MissingCompensation,
            callId: id,
            message: `Mutating call "${id}" must declare compensatedBy`,
          });
        }
      } else if (
        compensatedBy !== Compensation.None &&
        !this.byId.has(compensatedBy)
      ) {
        issues.push({
          code: RegistryIssueCode.UnknownCompensation,
          callId: id,
          message: `Call "${id}" is compensated by "${compensatedBy}", which is not registered`,
        });
      }

      const budget = metadata.callBudgetMs();
      if (budget > this.maxCallBudgetMs) {
        issues.push({
          code: RegistryIssueCode.CallBudgetExceeded,
          callId: id,
          message: `Call "${id}" can take ${budget} ms (attempts and backoffs), above the ${this.maxCallBudgetMs} ms budget`,
        });
      }
    }

    return issues;
  }

  /**
   * Checks that the registry is valid.
   * @throws InternalApiError with every problem listed if the registry is not valid.
   */
  assertValid(): void {
    const issues = this.validate();
    if (issues.length === 0) {
      return;
    }
    throw new InternalApiError(
      ContractRegistry.errorCodeOf(issues),
      `Invalid contract registry:\n${issues.map((issue) => `  ${issue.message}`).join('\n')}`,
    );
  }

  /**
   * Returns the first contract registered with that `id`.
   * @param id Call id.
   * @returns The contract, or `undefined`.
   */
  get(id: string): RegisteredContract | undefined {
    return this.byId.get(id);
  }

  /**
   * Returns one entry per call id.
   * @returns The calls.
   */
  calls(): RegisteredContract[] {
    return [...this.byId.values()];
  }

  /** Returns the `assertValid` code: the one of the most severe problem type. */
  private static errorCodeOf(
    issues: readonly RegistryIssue[],
  ): InternalApiErrorCode {
    const has = (code: RegistryIssueCode): boolean =>
      issues.some((issue) => issue.code === code);
    if (has(RegistryIssueCode.DuplicateId)) {
      return InternalApiErrorCode.DuplicateCall;
    }
    if (
      has(RegistryIssueCode.MissingCompensation) ||
      has(RegistryIssueCode.UnknownCompensation)
    ) {
      return InternalApiErrorCode.MissingCompensation;
    }
    return InternalApiErrorCode.CallBudgetExceeded;
  }
}
