import { Compensation, type RpcDefinition } from '@contracts/platform';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type {
  ContractRegistryCollaborators,
  ContractRegistryOptions,
} from './contract-registry-options.ts';
import type { JsonSafetyChecker } from './json-safety-checker.ts';
import type { RpcResolver } from './rpc-resolver.ts';
import type { RpcDescriptor } from './rpc-descriptor.ts';
import type { RpcMetadata } from './rpc-metadata.ts';
import type { RpcSchemas } from './rpc-schemas.ts';

/** Type of problem that `ContractRegistry.validate()` finds. */
export enum RegistryIssueCode {
  DuplicateId = 'duplicate-id',
  MissingCompensation = 'missing-compensation',
  UnknownCompensation = 'unknown-compensation',
  CallBudgetExceeded = 'call-budget-exceeded',
}

/** Problem that `ContractRegistry.validate()` finds. */
export interface RegistryIssue {
  readonly code: RegistryIssueCode;
  readonly callId: string;
  readonly message: string;
}

/** Registered call with its metadata and schemas. */
export interface RegisteredContract {
  readonly id: string;
  readonly metadata: RpcMetadata;
  /** Input and output schemas. */
  readonly contract: RpcSchemas;
  readonly descriptor: RpcDescriptor;
}

/** Catalog of the RPCs a service publishes. */
export class ContractRegistry {
  private static readonly DEFAULT_MAX_CALL_BUDGET_MS = 25_000;

  private readonly entries: RegisteredContract[] = [];
  private readonly byId = new Map<string, RegisteredContract>();
  private readonly maxCallBudgetMs: number;
  private readonly resolver: RpcResolver;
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
   * Registers calls from their `defineRpc` descriptor.
   * Duplicates are accepted here and reported by `validate()`.
   * @param definitions Call descriptors.
   * @throws InternalApiError `InvalidCall` for any other value and
   *   `NonJsonSafeSchema` for schemas that do not survive JSON transport.
   */
  register(...definitions: RpcDefinition[]): void {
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
          message: `RPC id "${id}" is registered more than once`,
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
   * @param id RPC id.
   * @returns The contract, or `null`.
   */
  get(id: string): RegisteredContract | null {
    return this.byId.get(id) ?? null;
  }

  /**
   * Returns one entry per RPC id.
   * @returns The RPCs.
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
