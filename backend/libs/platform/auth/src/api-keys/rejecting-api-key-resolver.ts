import { ApiKeyResolver } from './api-key-resolver.ts';
import type { ApiKeyPrincipal } from './api-key-principal.ts';

/** Resolver for the services that do not accept API keys: none is valid. */
export class RejectingApiKeyResolver extends ApiKeyResolver {
  override async resolve(): Promise<ApiKeyPrincipal | undefined> {
    return undefined;
  }
}
