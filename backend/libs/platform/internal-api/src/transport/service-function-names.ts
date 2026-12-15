import { RpcMetadata } from '../contract/rpc-metadata.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';

/**
 * Name of the function of each service this process invokes directly. The service that owns an RPC is the first
 * segment of its id.
 */
export class ServiceFunctionNames {
  private readonly names: ReadonlyMap<string, string>;

  /**
   * @param names Function name per service name, for example `{ tasks: 'acme-dev-tasks-api' }`.
   * @throws InternalApiError `InvalidConfiguration` if a name is blank.
   */
  constructor(names: Readonly<Record<string, string>>) {
    for (const [service, name] of Object.entries(names)) {
      if (name.trim() === '') {
        throw new InternalApiError(
          InternalApiErrorCode.InvalidConfiguration,
          `The function name of service "${service}" is blank`,
        );
      }
    }
    this.names = new Map(Object.entries(names));
  }

  /** The services that have a function name. */
  get services(): readonly string[] {
    return [...this.names.keys()];
  }

  /**
   * Whether the service that owns `callId` is invoked as a function.
   * @param callId RPC id.
   * @returns `true` when it has a function name.
   */
  covers(callId: string): boolean {
    return this.names.has(RpcMetadata.serviceOf(callId));
  }

  /**
   * Returns the function name of the service that owns `callId`.
   * @param callId RPC id.
   * @returns The function name.
   * @throws InternalApiError `UnknownService` if that service has no function name.
   */
  nameFor(callId: string): string {
    const service = RpcMetadata.serviceOf(callId);
    const name = this.names.get(service);
    if (name === undefined) {
      throw new InternalApiError(
        InternalApiErrorCode.UnknownService,
        `No function name is configured for service "${service}"`,
      );
    }
    return name;
  }
}
