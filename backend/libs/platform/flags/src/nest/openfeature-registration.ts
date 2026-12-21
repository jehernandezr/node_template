import type {
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { OpenFeature } from '@openfeature/server-sdk';
import type { OpenFeatureFlagProvider } from '../openfeature-flag-provider.ts';

/** Sets the flag provider as the OpenFeature provider of the process once it starts, and closes it on shutdown. */
export class OpenFeatureRegistration
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  /**
   * @param provider The provider over the service's rules.
   */
  constructor(private readonly provider: OpenFeatureFlagProvider) {}

  /** Registers the provider, so `OpenFeature.getClient()` reads the service's rules. */
  async onApplicationBootstrap(): Promise<void> {
    await OpenFeature.setProviderAndWait(this.provider);
  }

  /** Closes the OpenFeature providers of the process. */
  async onApplicationShutdown(): Promise<void> {
    await OpenFeature.close();
  }
}
