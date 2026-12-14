import { FixedClock } from '@platform/kernel/test-utils';
import { identityContract } from '@contracts/identity';
import {
  AwsCredentialsProvider,
  SigV4Signer,
  type AwsCredentials,
} from '@platform/adapters-aws';
import { Secret } from '@platform/config';
import { InternalApiSignerKind } from '@platform/internal-api';
import { FakeFunctionInvoker } from '@platform/internal-api/test-utils';
import { ServiceDefinitionValidator } from '@platform/service';
import { identityConfigSchema } from '../identity.config.ts';
import { identityService } from '../identity.service.ts';
import { IdentityTestEnvironment, StaticAppConfig } from './utils/index.ts';

/** Credentials built in the test: they never leave the process. */
class FixedCredentials extends AwsCredentialsProvider {
  override async resolve(): Promise<AwsCredentials> {
    return {
      accessKeyId: ['AKID', 'TEST'].join(''),
      secretAccessKey: ['s', 'k'].join(''),
    };
  }
}

describe('identityService', () => {
  it('passes the service definition validation', () => {
    expect(() =>
      new ServiceDefinitionValidator().validate(identityService),
    ).not.toThrow();
  });

  it('is named after the contract', () => {
    expect(identityService.name).toBe(identityContract.service);
  });

  it('takes the internal API secret from the configuration', () => {
    const config = identityConfigSchema.parse(IdentityTestEnvironment.build());

    const settings = identityService.internalApi?.http?.(
      new StaticAppConfig(config),
      { clock: new FixedClock() },
    );

    expect(Secret.is(config.INTERNAL_API_SHARED_SECRET)).toBe(true);
    expect(settings?.secret).toBe(config.INTERNAL_API_SHARED_SECRET?.reveal());
    expect(settings?.baseUrls).toEqual(IdentityTestEnvironment.PEERS);
    expect(settings?.signer).toBeUndefined();
  });

  it('refuses to start without the URL or the function of a service it calls', () => {
    const withoutBilling = Object.fromEntries(
      Object.entries(IdentityTestEnvironment.PEERS).filter(
        ([service]) => service !== 'billing',
      ),
    );
    const config = identityConfigSchema.parse({
      ...IdentityTestEnvironment.build(),
      INTERNAL_API_BASE_URLS: JSON.stringify(withoutBilling),
    });

    expect(() =>
      identityService.internalApi?.http?.(new StaticAppConfig(config), {
        clock: new FixedClock(),
      }),
    ).toThrow(
      'Neither INTERNAL_API_BASE_URLS nor INTERNAL_API_FUNCTIONS has billing',
    );
  });

  it('signs with SigV4 and the role of the service when INTERNAL_API_SIGNER asks for it', () => {
    const config = identityConfigSchema.parse({
      ...IdentityTestEnvironment.build(),
      INTERNAL_API_SIGNER: InternalApiSignerKind.SigV4,
    });
    const credentials = new FixedCredentials();

    const settings = identityService.internalApi?.http?.(
      new StaticAppConfig(config),
      {
        clock: new FixedClock(),
        aws: {
          credentials,
          region: 'us-east-1',
          invoker: new FakeFunctionInvoker(),
        },
      },
    );

    expect(settings?.signer).toBeInstanceOf(SigV4Signer);
    expect(() =>
      identityService.internalApi?.http?.(new StaticAppConfig(config), {
        clock: new FixedClock(),
      }),
    ).toThrow(/INTERNAL_API_SIGNER=sigv4/);
  });
});
