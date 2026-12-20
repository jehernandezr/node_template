import type { Provider } from '@nestjs/common';
import { SocialProvider } from '@contracts/identity';
import { HttpJwksFetcher, JwkCodec, RemoteJwksKeySource } from '@platform/auth';
import { Clock } from '@platform/kernel';
import { IdentitySettings } from '../../../identity.settings.ts';
import { EphemeralStore } from '../../../shared/ephemeral/ephemeral-store.ts';
import { SocialTokenVerifier } from '../ports/social-token-verifier.ts';
import {
  OidcSocialTokenVerifier,
  type OidcProviderSettings,
} from './oidc-social-token-verifier.ts';

/** The `SocialTokenVerifier` of the providers whose client ids `IDENTITY_SOCIAL_*_CLIENT_IDS` lists. */
export const SocialTokenVerifierProviders: Provider[] = [
  {
    provide: SocialTokenVerifier,
    useFactory: (
      settings: IdentitySettings,
      store: EphemeralStore,
      clock: Clock,
    ): SocialTokenVerifier => {
      const clientIds: Readonly<Record<SocialProvider, readonly string[]>> = {
        [SocialProvider.Google]:
          settings.values.IDENTITY_SOCIAL_GOOGLE_CLIENT_IDS,
        [SocialProvider.Apple]:
          settings.values.IDENTITY_SOCIAL_APPLE_CLIENT_IDS,
      };
      const providers = new Map<SocialProvider, OidcProviderSettings>(
        Object.values(SocialProvider).map((provider) => {
          const { jwksUrl, issuers } =
            OidcSocialTokenVerifier.PROVIDERS[provider];
          return [
            provider,
            {
              issuers,
              clientIds: clientIds[provider],
              keys: new RemoteJwksKeySource(
                new HttpJwksFetcher(jwksUrl),
                clock,
                (jwk) => JwkCodec.publicKeyFromRsaJwk(jwk),
              ),
            },
          ];
        }),
      );
      return new OidcSocialTokenVerifier(providers, store, clock);
    },
    inject: [IdentitySettings, EphemeralStore, Clock],
  },
];
