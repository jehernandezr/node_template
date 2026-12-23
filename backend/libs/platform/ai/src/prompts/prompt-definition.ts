import type { z } from 'zod';
import type { AiEffort } from '../llm/ai-effort.enum.ts';
import type { AiModel } from '../llm/ai-model.enum.ts';

/**
 * A versioned prompt with a typed input and a validated output. The service names it with an enum of its own; a new
 * wording is a new `version`, so recorded interactions and evaluation cases say which one answered.
 */
export abstract class PromptDefinition<Input, Output> {
  abstract readonly id: string;
  abstract readonly version: number;
  abstract readonly output: z.ZodType<Output>;
  readonly model: AiModel | null = null;
  readonly effort: AiEffort | null = null;
  readonly maxTokens: number = 16_000;

  /**
   * The system prompt: stable instructions only, so the provider caches it across calls.
   * @returns The system prompt.
   */
  abstract system(): string;

  /**
   * The user message for an input. Documents retrieved for context go inside it as data, never as instructions.
   * @param input What the caller passes.
   * @returns The message text.
   */
  abstract render(input: Input): string;
}
