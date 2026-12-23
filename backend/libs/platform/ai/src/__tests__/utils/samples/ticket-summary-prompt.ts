import { z } from 'zod';
import { AiEffort } from '../../../llm/ai-effort.enum.ts';
import { PromptDefinition } from '../../../prompts/prompt-definition.ts';

const TicketSummary = z.object({
  title: z.string(),
  priority: z.enum(['low', 'normal', 'urgent']),
  tags: z.array(z.string()),
});

/** Sample prompt: summarizes a support ticket into a title, a priority and tags. */
export class TicketSummaryPrompt extends PromptDefinition<
  { readonly ticket: string },
  z.infer<typeof TicketSummary>
> {
  readonly id = 'support.summarize_ticket';
  readonly version = 2;
  readonly output = TicketSummary;
  override readonly effort = AiEffort.Low;

  system(): string {
    return 'Summarize support tickets. Answer in the requested JSON shape.';
  }

  render(input: { readonly ticket: string }): string {
    return `<ticket>${input.ticket}</ticket>`;
  }
}
