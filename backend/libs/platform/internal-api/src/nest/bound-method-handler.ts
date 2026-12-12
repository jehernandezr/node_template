import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type { HandlerResult } from '../server/handler-result.ts';
import { RpcHandler } from '../server/rpc-handler.ts';
import type { RpcMeta } from '../transport/rpc-meta.ts';

/** Adapts a method decorated with `@InternalHandler` to the `RpcHandler` port. */
export class BoundMethodHandler extends RpcHandler {
  private readonly method: (
    input: unknown,
    context: RpcMeta,
  ) => Promise<HandlerResult<unknown>>;

  constructor(
    private readonly instance: object,
    methodName: string,
  ) {
    super();
    const candidate = (instance as Record<string, unknown>)[methodName];
    if (typeof candidate !== 'function') {
      throw new InternalApiError(
        InternalApiErrorCode.InvalidConfiguration,
        `"${methodName}" is not a method of the handler provider`,
      );
    }
    this.method = candidate as BoundMethodHandler['method'];
  }

  /** Calls `instance[methodName](input, context)` and returns what that method returns. */
  override handle(
    input: unknown,
    context: RpcMeta,
  ): Promise<HandlerResult<unknown>> {
    return this.method.call(this.instance, input, context);
  }
}
