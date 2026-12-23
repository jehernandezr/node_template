import { SuiteApi } from '@platform/kernel/test-utils';
import { PromptEvalRunner } from '../evals/prompt-eval-runner.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { AiPrompts } from '../prompts/ai-prompts.ts';
import { InMemoryAiUsage } from '../usage/in-memory-ai-usage.ts';
import { PromptEvalGate, TicketSummaryEvals } from './utils/index.ts';

const summary = (priority: string) =>
  JSON.stringify({ title: 'Ticket', priority, tags: [] });

const promptsAnswering = (...answers: string[]) =>
  new AiPrompts(
    new ScriptedLlmProvider(
      answers.map((answer) => ScriptedLlmProvider.text(answer)),
    ),
    new InMemoryAiUsage(),
  );

class RecordedSuites extends SuiteApi {
  readonly described: string[] = [];
  readonly skipped: string[] = [];

  describe(name: string): void {
    this.described.push(name);
  }

  skip(name: string): void {
    this.skipped.push(name);
  }

  it(): void {}
}

describe('PromptEvalRunner', () => {
  it('passes a suite whose cases all pass their checks', async () => {
    const report = await new PromptEvalRunner(
      promptsAnswering(summary('urgent'), summary('low')),
    ).run(new TicketSummaryEvals());

    expect(report).toEqual({
      prompt: 'support.summarize_ticket@2',
      total: 2,
      passed: 2,
      passRate: 1,
      ok: true,
      failures: [],
    });
  });

  it('fails a case on its check or on an answer that breaks the schema, and keeps going', async () => {
    const report = await new PromptEvalRunner(
      promptsAnswering('not json', summary('urgent')),
    ).run(new TicketSummaryEvals());

    expect(report.passed).toBe(0);
    expect(report.ok).toBe(false);
    expect(report.failures).toEqual([
      {
        caseName: 'a declined card at checkout is urgent',
        reason: expect.stringContaining('not JSON'),
      },
      {
        caseName: 'a question about invoices is not urgent',
        reason: 'marked urgent',
      },
    ]);
  });

  it('accepts the pass rate the suite asks for', async () => {
    const report = await new PromptEvalRunner(
      promptsAnswering(summary('urgent'), summary('urgent')),
    ).run(new TicketSummaryEvals());

    expect(report).toMatchObject({ passed: 1, passRate: 0.5, ok: true });
  });
});

describe('PromptEvalGate', () => {
  it('skips the evaluations unless AI_EVALS asks for them', () => {
    const suites = new RecordedSuites();

    new PromptEvalGate({}, suites).describeSuite(new TicketSummaryEvals());
    new PromptEvalGate({ AI_EVALS: 'require' }, suites).describeSuite(
      new TicketSummaryEvals(),
    );

    expect(suites.skipped).toEqual([
      'prompt evaluation of support.summarize_ticket@2',
    ]);
    expect(suites.described).toEqual([
      'prompt evaluation of support.summarize_ticket@2',
    ]);
  });

  it('rejects an unknown AI_EVALS value', () => {
    expect(() => new PromptEvalGate({ AI_EVALS: 'yes' }).enabled).toThrow(
      'AI_EVALS must be one of: skip, require',
    );
  });
});
