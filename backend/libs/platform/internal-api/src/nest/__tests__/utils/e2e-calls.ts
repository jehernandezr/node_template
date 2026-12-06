import { defineCall } from '@contracts/platform';
import { z } from 'zod';

/** Calls of the end-to-end flow between two internal API modules. */
export class E2eCalls {
  static readonly Greet = defineCall({
    id: 'greeter.messages.greet.v1',
    idempotent: true,
    mutating: false,
    description: 'Greets a person',
    input: z.object({ name: z.string().min(1) }),
    output: z.object({ greeting: z.string() }),
  });

  static readonly Flaky = defineCall({
    id: 'greeter.messages.flaky.v1',
    idempotent: true,
    mutating: false,
    description: 'Fails once, then answers',
    timeoutMs: 2000,
    retry: { maxAttempts: 3, baseMs: 1, maxMs: 2 },
    input: z.object({}),
    output: z.object({ attempts: z.number() }),
  });
}
