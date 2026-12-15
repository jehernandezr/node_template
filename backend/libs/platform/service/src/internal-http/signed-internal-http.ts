import { InternalRequestSignerSelector } from '@platform/adapters-aws';
import type { AppConfig } from '@platform/config';
import {
  InternalApiAuthKind,
  InternalApiSignerKind,
  LatticeIdentityAuthenticator,
  type InternalRpcAuthenticator,
  type InternalRequestSigner,
} from '@platform/internal-api';
import type {
  ServiceInternalFunctions,
  ServiceInternalHttpContext,
  ServiceInternalHttpSettings,
} from '../service-internal-api.ts';
import type { InternalHttpConfig } from './internal-http.config.ts';

/**
 * HTTP transport of a service's internal API. Incoming calls are authenticated as `INTERNAL_API_AUTH` says: with the
 * shared HMAC secret locally, or by the caller role VPC Lattice verified in AWS. Outgoing ones are signed with the
 * `INTERNAL_API_SIGNER` signer: HMAC locally and SigV4 with the service role when the destination validates with IAM.
 */
export class SignedInternalHttp {
  private readonly selector = new InternalRequestSignerSelector();

  /**
   * @param callees services this one calls; each one needs its URL in `INTERNAL_API_BASE_URLS` or its function in
   *   `INTERNAL_API_FUNCTIONS`.
   */
  constructor(private readonly callees: readonly string[] = []) {}

  /**
   * Builds the signed internal HTTP settings of the service: its URLs, the functions of the callees that run on
   * Lambda, signer, authenticator and, with HMAC, the secrets incoming calls may be signed with.
   * @param config Service configuration.
   * @param context Service clock and, with the AWS adapter, its credentials and region.
   * @returns The settings.
   * @throws Error if a service in `callees` has neither a URL nor a function, so the service does not start without
   *   being able to call it; if a service has both; if `INTERNAL_API_FUNCTIONS` is set without the AWS adapter; if `INTERNAL_API_SHARED_SECRET` is missing while the authentication or the signer is HMAC; if
   *   `INTERNAL_API_ROLE_PREFIX` is missing with IAM authentication; or with SigV4 without the AWS adapter, which has
   *   the credentials to sign with.
   */
  settings(
    config: AppConfig,
    context: ServiceInternalHttpContext,
  ): ServiceInternalHttpSettings {
    const values = config.root<InternalHttpConfig>();
    const baseUrls = values.INTERNAL_API_BASE_URLS;
    const functionNames = values.INTERNAL_API_FUNCTIONS;
    const missing = this.callees.filter(
      (callee) => !(callee in baseUrls) && !(callee in functionNames),
    );
    if (missing.length > 0) {
      throw new Error(
        `Neither INTERNAL_API_BASE_URLS nor INTERNAL_API_FUNCTIONS has ${missing.join(', ')}`,
      );
    }
    const both = Object.keys(functionNames).filter(
      (service) => service in baseUrls,
    );
    if (both.length > 0) {
      throw new Error(
        `INTERNAL_API_BASE_URLS and INTERNAL_API_FUNCTIONS both have ${both.join(', ')}`,
      );
    }
    const usesHmac =
      values.INTERNAL_API_AUTH === InternalApiAuthKind.Hmac ||
      values.INTERNAL_API_SIGNER === InternalApiSignerKind.Hmac;
    const hmacSecret = values.INTERNAL_API_SHARED_SECRET?.reveal();
    if (usesHmac && hmacSecret === undefined) {
      throw new Error(
        'INTERNAL_API_SHARED_SECRET is required while INTERNAL_API_AUTH or INTERNAL_API_SIGNER is hmac',
      );
    }
    const previous = values.INTERNAL_API_SHARED_SECRET_PREVIOUS;
    return {
      baseUrls,
      ...(hmacSecret === undefined ? {} : { secret: hmacSecret }),
      ...(hmacSecret === undefined || previous === undefined
        ? {}
        : { previousSecret: previous.reveal() }),
      ...this.authenticatorOf(values),
      ...this.signerOf(values, context, hmacSecret ?? ''),
      ...this.functionsOf(functionNames, context),
    };
  }

  private functionsOf(
    names: Readonly<Record<string, string>>,
    context: ServiceInternalHttpContext,
  ): { functions?: ServiceInternalFunctions } {
    if (Object.keys(names).length === 0) {
      return {};
    }
    if (context.aws === undefined) {
      throw new Error(
        'INTERNAL_API_FUNCTIONS needs the AWS adapter to invoke the functions',
      );
    }
    return { functions: { names, invoker: context.aws.invoker } };
  }

  private authenticatorOf(values: InternalHttpConfig): {
    authenticator?: InternalRpcAuthenticator;
  } {
    if (values.INTERNAL_API_AUTH === InternalApiAuthKind.Hmac) {
      return {};
    }
    if (values.INTERNAL_API_ROLE_PREFIX === undefined) {
      throw new Error(
        'INTERNAL_API_AUTH=iam needs INTERNAL_API_ROLE_PREFIX to map caller roles to services',
      );
    }
    return {
      authenticator: new LatticeIdentityAuthenticator({
        rolePrefix: values.INTERNAL_API_ROLE_PREFIX,
        callers: values.INTERNAL_API_CALLERS,
      }),
    };
  }

  private signerOf(
    values: InternalHttpConfig,
    context: ServiceInternalHttpContext,
    hmacSecret: string,
  ): { signer?: InternalRequestSigner } {
    if (values.INTERNAL_API_SIGNER === InternalApiSignerKind.Hmac) {
      return {};
    }
    if (context.aws === undefined) {
      throw new Error(
        'INTERNAL_API_SIGNER=sigv4 needs the AWS adapter to sign with the service role',
      );
    }
    return {
      signer: this.selector.select(values.INTERNAL_API_SIGNER, {
        hmacSecret,
        clock: context.clock,
        credentials: context.aws.credentials,
        sigv4: {
          region: context.aws.region,
          service: values.INTERNAL_API_SIGV4_SERVICE,
        },
      }),
    };
  }
}
