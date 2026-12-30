import type { PromptDefinition } from '../prompts/prompt-definition.ts';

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

/**
 * The evaluation cases of one prompt, kept next to it: CI runs them against the real model when the prompt changes, so
 * a new version must pass at least `minPassRate` of them before it ships.
 */
export abstract class PromptEvalSuite<Input, Output> {
  /** Share of the cases that must pass, from 0 to 1; all of them unless the suite says otherwise. */
  readonly minPassRate: number = 1;

  /** The prompt under evaluation, in the version that ships. */
  abstract readonly prompt: PromptDefinition<Input, Output>;

  /** The cases, each with its input and its check. */
  abstract readonly cases: readonly PromptEvalCase<Input, Output>[];
}
