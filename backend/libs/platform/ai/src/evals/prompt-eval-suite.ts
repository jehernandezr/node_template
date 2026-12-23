import type { PromptDefinition } from '../prompts/prompt-definition.ts';
import type { PromptEvalCase } from './prompt-eval-case.ts';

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
