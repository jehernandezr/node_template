import {
  Inject,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { validateContract } from '@contracts/platform';
import { AppConfig, DeployEnvironment, ServiceConfig } from '@platform/config';
import { LoggerPort, MetricsPort } from '@platform/observability';
import { map, type Observable } from 'rxjs';
import { HttpMetric } from '../http-metric.enum.ts';
import type { HttpModuleOptions } from './http-module-options.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';
import type { PipelineRequest } from './pipeline-request.ts';
import { HTTP_OPTIONS } from './http.tokens.ts';

/** What `ContractOutputInterceptor` does with a response that breaks the schema of its route. */
export enum ContractOutputMode {
  /** The response becomes a server error, `PLATFORM.INTERNAL.UNEXPECTED`. */
  Enforce = 'enforce',
  /** The response goes out as it is; the violation is logged and counted. */
  Report = 'report',
  /** Responses are not checked. */
  Off = 'off',
}

/**
 * Validates the response against the route's schema. The deployed environment (`DEPLOY_ENVIRONMENT`) decides what a
 * deviation does: outside `prod` it is a server error that comes out as `PLATFORM.INTERNAL.UNEXPECTED`; in `prod`
 * the response goes out as it is, and the deviation is logged and counted in `http.response.contract_violations`.
 * `validateOutput` overrides that choice: `true` always fails, `false` never checks.
 */
@Injectable()
export class ContractOutputInterceptor implements NestInterceptor {
  private readonly mode: ContractOutputMode;

  constructor(
    @Inject(HTTP_OPTIONS) options: HttpModuleOptions,
    appConfig: AppConfig,
    private readonly logger: LoggerPort,
    private readonly metrics: MetricsPort,
  ) {
    this.mode = ContractOutputInterceptor.modeOf(
      options.validateOutput,
      appConfig.get(ServiceConfig).DEPLOY_ENVIRONMENT,
    );
  }

  /**
   * Checks the response of a contract route against its schema and enforces or reports a deviation, by mode.
   * @param context Execution context of the request.
   * @param next The handler of the route.
   * @returns The response of the handler.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const call = context.switchToHttp().getRequest<PipelineRequest>()[
      HttpRequestKey.Call
    ];
    const schema = call?.route.response ?? null;
    if (
      this.mode === ContractOutputMode.Off ||
      call === undefined ||
      schema === null
    ) {
      return next.handle();
    }
    const routeId = call.route.id;
    return next.handle().pipe(
      map((value: unknown) => {
        const result = validateContract(schema, value);
        if (!result.ok) {
          this.deviation(
            routeId,
            result.errors
              .map((error) => `${error.field ?? '(root)'}:${error.code}`)
              .join(', '),
          );
        }
        return value;
      }),
    );
  }

  private deviation(routeId: string, problems: string): void {
    const message = `Response of ${routeId} does not match its contract: ${problems}`;
    if (this.mode === ContractOutputMode.Enforce) {
      throw new Error(message);
    }
    this.logger.error('response does not match its contract', {
      route: routeId,
      problems,
    });
    this.metrics.increment(HttpMetric.ContractViolations, { route: routeId });
  }

  private static modeOf(
    validateOutput: boolean | undefined,
    environment: DeployEnvironment,
  ): ContractOutputMode {
    if (validateOutput !== undefined) {
      return validateOutput
        ? ContractOutputMode.Enforce
        : ContractOutputMode.Off;
    }
    return environment === DeployEnvironment.Prod
      ? ContractOutputMode.Report
      : ContractOutputMode.Enforce;
  }
}
