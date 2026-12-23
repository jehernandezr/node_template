import { z } from 'zod';
import { IdSchema } from '@contracts/platform';
import { TasksLimits } from '../constants/tasks.constants.ts';
import type {
  AskAssistantRequest,
  AssistantAnswer,
} from '../types/assistant.type.ts';

export const AskAssistantRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(TasksLimits.questionMax),
  })
  .describe(
    'A question about the tasks of the active tenant.',
  ) satisfies z.ZodType<AskAssistantRequest>;

export const AssistantAnswerSchema = z
  .object({
    answer: z.string(),
    taskIds: z.array(IdSchema),
  })
  .describe(
    'The answer of the assistant and the tasks it looked at.',
  ) satisfies z.ZodType<AssistantAnswer>;
