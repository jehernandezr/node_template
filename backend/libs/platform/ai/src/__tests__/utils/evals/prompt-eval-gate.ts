import Anthropic from '@anthropic-ai/sdk';
import { JestSuiteApi, type SuiteApi } from '@platform/kernel/test-utils';
import { AnthropicLlmProvider } from '../../../anthropic/anthropic-llm-provider.ts';
import { PromptEvalRunner } from '../../../evals/prompt-eval-runner.ts';
import type { PromptEvalSuite } from '../../../evals/prompt-eval-suite.ts';
import { AiPrompts } from '../../../prompts/ai-prompts.ts';
import { RedactingLlmProvider } from '../../../redaction/redacting-llm-provider.ts';
import { InMemoryAiUsage } from '../../../usage/in-memory-ai-usage.ts';

/**
 * Decides whether the prompt evaluations run, the way `ContainerRuntime` does for containers: `AI_EVALS=require`
 * runs them against the Claude API with `ANTHROPIC_API_KEY` and fails without it; otherwise they are skipped, so the
 * unit tests never call a paid model.
 */
export class PromptEvalGate {
  static readonly REQUIRE = 'require';
  static readonly SKIP = 'skip';

  constructor(
    private readonly env: Readonly<Record<string, string | undefined>>,
    private readonly suites: SuiteApi = new JestSuiteApi(),
  ) {}

  /** Whether `AI_EVALS` asks for the evaluations; an unknown value throws. */
  get enabled(): boolean {
    const raw = this.env['AI_EVALS'] ?? '';
    if (raw === '' || raw === PromptEvalGate.SKIP) {
      return false;
    }
    if (raw === PromptEvalGate.REQUIRE) {
      return true;
    }
    throw new Error(
      `AI_EVALS must be one of: ${PromptEvalGate.SKIP}, ${PromptEvalGate.REQUIRE}`,
    );
  }

  /**
   * Registers a suite that runs the evaluation and fails, listing the failed cases, when its pass rate is under the
   * minimum. Skipped unless the evaluations are enabled.
   * @param suite The prompt and its cases.
   * @param prompts The prompt runner; by default one over the Claude API with redaction, as services run it.
   */
  describeSuite<Input, Output>(
    suite: PromptEvalSuite<Input, Output>,
    prompts: AiPrompts | null = null,
  ): void {
    const name = `prompt evaluation of ${suite.prompt.id}@${suite.prompt.version}`;
    const body = (): void => {
      this.suites.it(
        `passes at least ${suite.minPassRate * 100}% of its cases`,
        async () => {
          const report = await new PromptEvalRunner(
            prompts ?? this.claudePrompts(),
          ).run(suite);
          if (!report.ok) {
            throw new Error(
              `${report.prompt} passed ${report.passed} of ${report.total}: ${report.failures
                .map((failure) => `${failure.caseName}: ${failure.reason}`)
                .join('; ')}`,
            );
          }
        },
      );
    };
    if (this.enabled) {
      this.suites.describe(name, body);
      return;
    }
    this.suites.skip(name, body);
  }

  private claudePrompts(): AiPrompts {
    const apiKey = this.env['ANTHROPIC_API_KEY'] ?? '';
    if (apiKey === '') {
      throw new Error('AI_EVALS=require needs ANTHROPIC_API_KEY');
    }
    return new AiPrompts(
      new RedactingLlmProvider(
        new AnthropicLlmProvider(new Anthropic({ apiKey })),
      ),
      new InMemoryAiUsage(),
    );
  }
}
