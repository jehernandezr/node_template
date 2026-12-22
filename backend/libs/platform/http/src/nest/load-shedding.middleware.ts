import { Injectable, type NestMiddleware } from '@nestjs/common';
import { AppConfig } from '@platform/config';
import { MetricsPort } from '@platform/observability';
import { HttpConfig } from '../http.config.ts';
import { HttpMetric } from '../http-metric.enum.ts';
import { HttpProblemError } from '../http-problem.error.ts';
import type { HttpResponseView } from '../http-response-view.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/** The response events that end a request, whether it was answered or the client went away. */
interface EndingResponse extends HttpResponseView {
  once(event: 'close', listener: () => void): unknown;
}

/**
 * Sheds load: counts the requests the instance is serving and, past `HTTP_MAX_IN_FLIGHT`, answers 503
 * `PLATFORM.RESILIENCE.OVERLOADED` with `Retry-After` at once, so a burst fails fast instead of making every request
 * slow. A request stops counting when its response closes, which also happens when the client leaves early. The
 * liveness and readiness probes are never shed: a busy instance is not a dead one, and the load balancer must not
 * drain the instances that are holding the load.
 */
@Injectable()
export class LoadSheddingMiddleware implements NestMiddleware {
  private static readonly PROBE_PATH = /\/health\/(?:live|ready)$/;

  private readonly maxInFlight: number;
  private readonly retryAfterSeconds: number;
  private inFlight = 0;

  constructor(
    config: AppConfig,
    private readonly metrics: MetricsPort,
  ) {
    const settings = config.get(HttpConfig);
    this.maxInFlight = settings.HTTP_MAX_IN_FLIGHT;
    this.retryAfterSeconds = Math.max(
      1,
      Math.ceil(settings.HTTP_SHED_RETRY_AFTER / 1000),
    );
  }

  use(
    request: PipelineRequest,
    response: EndingResponse,
    next: () => void,
  ): void {
    if (
      this.maxInFlight === 0 ||
      LoadSheddingMiddleware.PROBE_PATH.test(request.path)
    ) {
      next();
      return;
    }
    if (this.inFlight >= this.maxInFlight) {
      this.metrics.increment(HttpMetric.ShedRequests);
      throw HttpProblemError.overloaded(this.retryAfterSeconds);
    }
    this.inFlight += 1;
    response.once('close', () => {
      this.inFlight -= 1;
    });
    next();
  }
}
