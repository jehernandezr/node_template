import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { HttpExchange } from '../http-exchange.ts';
import type { HttpResponseView } from '../http-response-view.ts';
import { ExpressHttpExchange } from './express-http-exchange.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/** Builds the `HttpExchange` of the current request. */
export class ExchangeFactory {
  /**
   * Builds the exchange of the request and response.
   * @param _data Unused decorator data.
   * @param context Execution context.
   * @returns The exchange.
   */
  static create(_data: unknown, context: ExecutionContext): HttpExchange {
    const http = context.switchToHttp();
    return new ExpressHttpExchange(
      http.getRequest<PipelineRequest>(),
      http.getResponse<HttpResponseView>(),
    );
  }
}

/** `@Exchange()`: the `HttpExchange` with the client and the session cookie. */
export const Exchange = createParamDecorator(ExchangeFactory.create);
