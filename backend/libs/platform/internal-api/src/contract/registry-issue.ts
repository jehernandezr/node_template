import type { RegistryIssueCode } from './registry-issue-code.enum.ts';

/** Problem that `ContractRegistry.validate()` finds. */
export interface RegistryIssue {
  readonly code: RegistryIssueCode;
  readonly callId: string;
  readonly message: string;
}
