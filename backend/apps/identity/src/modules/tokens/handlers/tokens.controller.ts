import { ActingUser, type Actor } from '@platform/auth';
import {
  CurrentActor,
  Endpoint,
  Exchange,
  Resource,
} from '@platform/http/nest';
import { RateLimitTier, type HttpExchange } from '@platform/http';
import {
  GetJwksRoute,
  IssueBackofficeTokenRoute,
  type BackofficeToken,
  type Jwks,
} from '@contracts/identity';
import { IdentityResource } from '../../../shared/enums/identity-resource.enum.ts';
import { GetJwksUseCase } from '../application/get-jwks.use-case.ts';
import { IssueBackofficeTokenUseCase } from '../application/issue-backoffice-token.use-case.ts';

/** HTTP routes of the public signing keys and of the backoffice token. */
@Resource(IdentityResource.Tokens)
export class TokensController {
  /** The other services cache the JWKS for five minutes; a new key enters as a verification key before signing. */
  private static readonly CACHE_CONTROL = 'public, max-age=300';

  constructor(
    private readonly jwks: GetJwksUseCase,
    private readonly backofficeToken: IssueBackofficeTokenUseCase,
  ) {}

  /**
   * Publishes the JWKS with cache headers.
   * @param http Exchange whose response gets the cache headers.
   * @returns The public keys.
   */
  @Endpoint(GetJwksRoute)
  async getJwks(@Exchange() http: HttpExchange): Promise<Jwks> {
    const jwks = await this.jwks.execute();
    http.setHeader('Cache-Control', TokensController.CACHE_CONTROL);
    return jwks;
  }

  /**
   * Issues the caller's access token with audience `backoffice`.
   * @param actor Caller, with a platform role and a recent MFA.
   * @returns The token and when it expires.
   */
  @Endpoint(IssueBackofficeTokenRoute, { rateLimit: RateLimitTier.Sensitive })
  issueBackofficeToken(
    @CurrentActor() actor: Actor | null,
  ): Promise<BackofficeToken> {
    return this.backofficeToken.execute(ActingUser.of(actor));
  }
}
