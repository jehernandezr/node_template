/** One evaluation case of a prompt: an input and the check its output must pass. */
export interface PromptEvalCase<Input, Output> {
  readonly name: string;
  readonly input: Input;
  /**
   * Checks an output of the prompt.
   * @param output The validated output.
   * @returns Why it fails, or `null` when it passes.
   */
  readonly check: (output: Output) => string | null;
}
