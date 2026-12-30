import type { AiPrompts } from '../prompts/ai-prompts.ts';
import type { AiCallContext } from '../prompts/ai-call-context.ts';
import type { PromptEvalSuite } from './prompt-eval-suite.ts';

/** A case that did not pass: its name and why, from its check or from the call. */
export interface PromptEvalFailure {
  readonly caseName: string;
  readonly reason: string;
}

/** The result of running a suite: the prompt version, how many cases passed and whether that reaches the minimum. */
export interface PromptEvalReport {
  readonly prompt: string;
  readonly total: number;
  readonly passed: number;
  readonly passRate: number;
  readonly ok: boolean;
  readonly failures: readonly PromptEvalFailure[];
}

/**
 * Runs the cases of a `PromptEvalSuite` one after another through `AiPrompts`, so each output is validated by the
 * prompt's schema first. A call that throws fails its case with the error's message and the run goes on.
 */
export class PromptEvalRunner {
  /** Who the evaluation calls are charged to. */
  static readonly CONTEXT: AiCallContext = {
    tenantId: 'prompt-evals',
    userId: null,
  };

  /**
   * @param prompts The prompt runner, over the provider being evaluated.
   * @param context Who the calls are charged to.
   */
  constructor(
    private readonly prompts: AiPrompts,
    private readonly context: AiCallContext = PromptEvalRunner.CONTEXT,
  ) {}

  /**
   * Runs every case of a suite.
   * @param suite The prompt and its cases.
   * @returns How many passed, which failed and why, and whether the pass rate reaches the suite's minimum.
   */
  async run<Input, Output>(
    suite: PromptEvalSuite<Input, Output>,
  ): Promise<PromptEvalReport> {
    const failures: PromptEvalFailure[] = [];
    for (const evalCase of suite.cases) {
      const outcome = await this.outputOf(suite, evalCase.input);
      const reason =
        typeof outcome === 'string' ? outcome : evalCase.check(outcome.value);
      if (reason !== null) {
        failures.push({ caseName: evalCase.name, reason });
      }
    }
    const total = suite.cases.length;
    const passed = total - failures.length;
    const passRate = total === 0 ? 0 : passed / total;
    return {
      prompt: `${suite.prompt.id}@${suite.prompt.version}`,
      total,
      passed,
      passRate,
      ok: total > 0 && passRate >= suite.minPassRate,
      failures,
    };
  }

  private async outputOf<Input, Output>(
    suite: PromptEvalSuite<Input, Output>,
    input: Input,
  ): Promise<{ readonly value: Output } | string> {
    try {
      return {
        value: await this.prompts.run(this.context, suite.prompt, input),
      };
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }
}
