/** A case that did not pass: its name and why, from its check or from the call. */
export interface PromptEvalFailure {
  readonly caseName: string;
  readonly reason: string;
}

/** The result of running a suite: the prompt version, how many cases passed and whether that reaches the minimum. */
export interface PromptEvalReport {
  readonly prompt: string;
  readonly total: number;
  readonly passed: number;
  readonly passRate: number;
  readonly ok: boolean;
  readonly failures: readonly PromptEvalFailure[];
}
