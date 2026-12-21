import { DurationMs } from '@platform/kernel';
import {
  ConfigSection,
  envDuration,
  envList,
  envNumber,
} from '@platform/config';
import { z } from 'zod';

const WEB_ORIGIN_PROTOCOLS: readonly string[] = ['http:', 'https:'];

/**
 * HTTP entry variables. `SESSION_IDLE_TTL` is the same variable read by the service that
 * issues sessions: the cookie lasts as long as the idle window.
 */
export const httpConfigSchema = z.object({
  /**
   * Allowed origins for CORS and for the `Origin` policy, comma-separated. Each one is an `http` or `https` origin
   * with no path, query or trailing slash, as browsers send it in `Origin`, such as `https://app.example.com`.
   */
  WEB_ORIGINS: envList()
    .pipe(
      z.array(
        z
          .string()
          .refine(
            (origin) =>
              URL.canParse(origin) &&
              WEB_ORIGIN_PROTOCOLS.includes(new URL(origin).protocol) &&
              new URL(origin).origin === origin,
            'expected an origin such as https://app.example.com',
          ),
      ),
    )
    .default([]),
  /** Session cookie lifetime. */
  SESSION_IDLE_TTL: envDuration().default(DurationMs.Day),
  /** Base of the Problem Details `type` URL. */
  PROBLEM_TYPE_BASE_URL: z.url().default('https://docs.node-template.dev'),
  /**
   * Requests one instance serves at once. Past it, a new request answers 503 `PLATFORM.RESILIENCE.OVERLOADED` with
   * `Retry-After` instead of queueing behind the others; `0` turns load shedding off. The health probes are never shed.
   */
  HTTP_MAX_IN_FLIGHT: envNumber({ min: 0 }).default(1000),
  /** `Retry-After` of a shed request. */
  HTTP_SHED_RETRY_AFTER: envDuration().default(5 * DurationMs.Second),
});

export type HttpSettings = z.infer<typeof httpConfigSchema>;

/** Configuration section that `HttpModule` validates at startup. */
export const HttpConfig = new ConfigSection<HttpSettings>(
  'http',
  httpConfigSchema,
);
