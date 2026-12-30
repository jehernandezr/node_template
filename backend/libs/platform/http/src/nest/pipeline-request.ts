import type { ClientInfo } from '../client-info.ts';
import type { EndpointCall } from '../endpoint-call.ts';
import type { HttpRequestView } from '../http-request-view.ts';
import type { RouteEventStream } from '../route-event-stream.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';

/**
 * The request as seen by the middlewares, the guard, the interceptors and the decorators: the minimal
 * view plus what the pipeline itself writes on it. This way nobody reads those properties with a
 * cast.
 */
export interface PipelineRequest extends HttpRequestView {
  /** Written by `OriginPolicyMiddleware`. */
  [HttpRequestKey.ClientInfo]?: ClientInfo;
  /** Written by `EndpointGuard`; absent in a controller without `@Endpoint`. */
  [HttpRequestKey.Call]?: EndpointCall;
  /** Written by `JsonBodyPolicyMiddleware` when the request has a body. */
  [HttpRequestKey.RawBody]?: Uint8Array;
  /** Written by `EventStreamInterceptor` when the route streams and the client asked for it. */
  [HttpRequestKey.Events]?: RouteEventStream;
}
