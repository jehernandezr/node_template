import {
  ConfigSection,
  envDuration,
  envNumber,
  secret,
} from '@platform/config';
import { DurationMs } from '@platform/kernel';
import { z } from 'zod';
import { AiProviderKind } from './ai-provider-kind.enum.ts';

/**
 * Variables of `@platform/ai`. `AI_PROVIDER=anthropic` needs `ANTHROPIC_API_KEY`; `scripted` answers every call with an
 * empty text and suits local runs only. `VOYAGE_API_KEY` is needed when the service embeds with Voyage AI, and
 * `VOYAGE_DIMENSIONS` must match the vector column of the search table.
 */
export const aiConfigSchema = z
  .object({
    AI_PROVIDER: z.enum(AiProviderKind).default(AiProviderKind.Scripted),
    ANTHROPIC_API_KEY: secret({ minLength: 1 }).optional(),
    /** Longest wait for one model call, retries included; long answers stream instead. */
    AI_TIMEOUT: envDuration().default(10 * DurationMs.Minute),
    /** Retries of the SDK on 408, 409, 429 and 5xx before `PROVIDER_UNAVAILABLE`. */
    AI_MAX_RETRIES: envNumber({ min: 0 }).default(2),
    /** Input and output tokens one user may spend in 24 hours, across the service's instances; `0` turns it off. */
    AI_USER_TOKENS_PER_DAY: envNumber({ min: 0, max: 1_000_000 }).default(0),
    VOYAGE_API_KEY: secret({ minLength: 1 }).optional(),
    VOYAGE_BASE_URL: z.url().default('https://api.voyageai.com'),
    VOYAGE_MODEL: z.string().trim().min(1).default('voyage-4'),
    VOYAGE_DIMENSIONS: envNumber({ min: 1 }).default(256),
    VOYAGE_TIMEOUT: envDuration().default(30 * DurationMs.Second),
  })
  .superRefine((settings, ctx) => {
    if (
      settings.AI_PROVIDER === AiProviderKind.Anthropic &&
      settings.ANTHROPIC_API_KEY === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['ANTHROPIC_API_KEY'],
        message: 'ANTHROPIC_API_KEY is required with AI_PROVIDER=anthropic',
      });
    }
  });

export type AiSettings = z.output<typeof aiConfigSchema>;

export const AiConfig = new ConfigSection<AiSettings>('ai', aiConfigSchema);
