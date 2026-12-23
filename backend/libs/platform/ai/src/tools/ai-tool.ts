import type { z } from 'zod';
import type { AiCallContext } from '../prompts/ai-call-context.ts';

/**
 * A use case the model may call. It runs with the tenant and user of the conversation, so their permissions apply. A
 * tool that changes data sets `confirm`, and the loop stops to ask the user before running it.
 */
export abstract class AiTool<Input = unknown> {
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly input: z.ZodType<Input>;
  readonly confirm: boolean = false;

  /**
   * Does the work of the use case for the model and describes the result in words or JSON it can read.
   * @param context Tenant and user of the conversation.
   * @param input Input already validated against `input`.
   * @returns What the model reads back, usually JSON.
   */
  abstract run(context: AiCallContext, input: Input): Promise<string>;
}
