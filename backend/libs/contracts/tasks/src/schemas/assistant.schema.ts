import { z } from 'zod';
import { IdSchema } from '@contracts/platform';
import { TasksLimits } from '../constants/tasks.constants.ts';
import type {
  AskAssistantRequest,
  AssistantAnswer,
  AssistantExchange,
  AssistantTaskRef,
  AssistantTextDelta,
} from '../types/assistant.type.ts';

export const AssistantExchangeSchema = z
  .object({
    question: z.string().trim().min(1).max(TasksLimits.questionMax),
    answer: z.string().max(TasksLimits.answerMax),
  })
  .describe(
    'An earlier question of the conversation and the answer it got.',
  ) satisfies z.ZodType<AssistantExchange>;

export const AskAssistantRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(TasksLimits.questionMax),
    history: z
      .array(AssistantExchangeSchema)
      .max(TasksLimits.historyMax)
      .optional(),
  })
  .describe(
    'A question about the tasks of the active tenant, after the earlier exchanges of its conversation, oldest first.',
  ) satisfies z.ZodType<AskAssistantRequest>;

export const AssistantTaskRefSchema = z
  .object({
    id: IdSchema,
    title: z.string(),
  })
  .describe(
    'A task the assistant looked at.',
  ) satisfies z.ZodType<AssistantTaskRef>;

export const AssistantAnswerSchema = z
  .object({
    answer: z.string(),
    tasks: z.array(AssistantTaskRefSchema),
  })
  .describe(
    'The answer of the assistant and the tasks it looked at.',
  ) satisfies z.ZodType<AssistantAnswer>;

export const AssistantTextDeltaSchema = z
  .object({ text: z.string().min(1) })
  .describe(
    "A piece of the answer's text, streamed as the model writes it.",
  ) satisfies z.ZodType<AssistantTextDelta>;
