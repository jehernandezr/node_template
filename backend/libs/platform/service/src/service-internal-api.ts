import type { Clock } from '@platform/kernel';
import type { AwsCredentialsProvider } from '@platform/adapters-aws';
import type { AppConfig } from '@platform/config';
import type {
  FunctionInvoker,
  InternalRpcAuthenticator,
  InternalRequestSigner,
} from '@platform/internal-api';

/** How an internal RPC reaches the owner of the call. */
export enum ServiceInternalTransport {
  /** Straight to the router of the same process: local mode and test mode. */
  InProcess = 'in-process',
  /** Over signed HTTP to another process. */
  Http = 'http',
}

/** Data of the internal API HTTP transport; it comes from the validated configuration. */
export interface ServiceInternalHttpSettings {
  /** Base URL per service name. */
  readonly baseUrls: Readonly<Record<string, string>>;
  /** HMAC secret shared between services; absent when neither the authentication nor the signer is HMAC. */
  readonly secret?: string;
  /** HMAC secret of the previous rotation, still accepted on incoming calls. */
  readonly previousSecret?: string;
  /** Outgoing signer; without a value, HMAC with `secret`. The service builds it according to `INTERNAL_API_SIGNER`. */
  readonly signer?: InternalRequestSigner;
  /** Verifier of incoming calls; without a value, HMAC with `secret`. The service builds it according to `INTERNAL_API_AUTH`. */
  readonly authenticator?: InternalRpcAuthenticator;
  readonly signatureWindowMs?: number;
  /** Callees that run on functions: the name of each one's function and the invoker that reaches them. */
  readonly functions?: ServiceInternalFunctions;
}

/** The callees a service invokes as functions instead of calling their server. */
export interface ServiceInternalFunctions {
  /** Function name per service name. */
  readonly names: Readonly<Record<string, string>>;
  readonly invoker: FunctionInvoker;
}

/** Credentials and region of the service role, used to sign with SigV4, and its invoker of Lambda functions. */
export interface ServiceAwsIdentity {
  readonly credentials: AwsCredentialsProvider;
  readonly region: string;
  readonly invoker: FunctionInvoker;
}

/** What the runtime offers the service to build its HTTP transport. */
export interface ServiceInternalHttpContext {
  /** The process clock, for the signatures of outgoing calls. */
  readonly clock: Clock;
  /** Only with the AWS adapter enabled. */
  readonly aws?: ServiceAwsIdentity;
}

/** How the service declares its internal API. */
export interface ServiceInternalApi {
  readonly transport: ServiceInternalTransport;
  /**
   * Required with `ServiceInternalTransport.Http`; it also authenticates incoming calls. The service
   * chooses its signer here according to `INTERNAL_API_SIGNER`.
   */
  readonly http?: (
    config: AppConfig,
    context: ServiceInternalHttpContext,
  ) => ServiceInternalHttpSettings;
}
