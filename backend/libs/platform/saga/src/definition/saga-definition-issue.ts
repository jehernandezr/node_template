import type { SagaDefinitionIssueCode } from './saga-definition-issue-code.enum.ts';

/** Issue found in a saga definition. */
export interface SagaDefinitionIssue {
  readonly code: SagaDefinitionIssueCode;
  readonly sagaType: string;
  readonly stepIndex?: number;
  readonly callId?: string;
  readonly message: string;
}
