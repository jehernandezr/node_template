import type { PromptEvalCase } from '../../../evals/prompt-eval-suite.ts';
import { PromptEvalSuite } from '../../../evals/prompt-eval-suite.ts';
import { TicketSummaryPrompt } from './ticket-summary-prompt.ts';

type Summary = {
  readonly title: string;
  readonly priority: string;
  readonly tags: readonly string[];
};

/** Sample evaluation of `TicketSummaryPrompt`: urgent payment failures and a routine question. */
export class TicketSummaryEvals extends PromptEvalSuite<
  { readonly ticket: string },
  Summary
> {
  readonly prompt = new TicketSummaryPrompt();
  override readonly minPassRate = 0.5;
  readonly cases: readonly PromptEvalCase<
    { readonly ticket: string },
    Summary
  >[] = [
    {
      name: 'a declined card at checkout is urgent',
      input: { ticket: 'My card is declined at checkout and I cannot pay.' },
      check: (output) =>
        output.priority === 'urgent' ? null : `priority ${output.priority}`,
    },
    {
      name: 'a question about invoices is not urgent',
      input: { ticket: 'Where can I download last month invoice?' },
      check: (output) =>
        output.priority === 'urgent' ? 'marked urgent' : null,
    },
  ];
}
