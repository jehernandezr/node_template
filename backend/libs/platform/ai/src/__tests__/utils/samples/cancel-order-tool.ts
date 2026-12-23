import { z } from 'zod';
import type { AiCallContext } from '../../../prompts/ai-call-context.ts';
import { AiTool } from '../../../tools/ai-tool.ts';

const Input = z.object({ orderId: z.string() });

/** Sample tool that changes data, so the loop asks the user before running it. */
export class CancelOrderTool extends AiTool<z.infer<typeof Input>> {
  readonly name = 'cancel_order';
  readonly description = 'Cancels an order of the current tenant.';
  readonly input = Input;
  override readonly confirm = true;
  readonly cancelled: string[] = [];

  async run(
    _context: AiCallContext,
    input: z.infer<typeof Input>,
  ): Promise<string> {
    this.cancelled.push(input.orderId);
    return JSON.stringify({ orderId: input.orderId, status: 'cancelled' });
  }
}
