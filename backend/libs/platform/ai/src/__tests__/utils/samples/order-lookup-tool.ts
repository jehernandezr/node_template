import { z } from 'zod';
import type { AiCallContext } from '../../../prompts/ai-call-context.ts';
import { AiTool } from '../../../tools/ai-tool.ts';

const Input = z.object({ orderId: z.string() });

/** Sample read-only tool: tells the status of an order of the tenant. */
export class OrderLookupTool extends AiTool<z.infer<typeof Input>> {
  readonly name = 'find_order';
  readonly description = 'Finds an order of the current tenant by id.';
  readonly input = Input;
  readonly seen: Array<{ tenantId: string; orderId: string }> = [];

  async run(
    context: AiCallContext,
    input: z.infer<typeof Input>,
  ): Promise<string> {
    this.seen.push({ tenantId: context.tenantId, orderId: input.orderId });
    if (input.orderId === 'missing') {
      throw new Error('order not found');
    }
    return JSON.stringify({ orderId: input.orderId, status: 'shipped' });
  }
}
