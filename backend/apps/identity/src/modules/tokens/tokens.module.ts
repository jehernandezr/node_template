import { Module } from '@nestjs/common';
import { GetJwksUseCase } from './application/get-jwks.use-case.ts';
import { IssueAccessTokenUseCase } from './application/issue-access-token.use-case.ts';
import { IssueBackofficeTokenUseCase } from './application/issue-backoffice-token.use-case.ts';
import { LocalTokensFacade } from './application/local-tokens.facade.ts';
import { TokensFacade } from './application/tokens.facade.ts';
import { TokensController } from './handlers/tokens.controller.ts';

import { AccessCoreModule } from '../access/access-core.module.ts';

/**
 * Signing keys, JWKS, access token issuance and the backoffice token. `SigningKeyProvider` is provided by `IdentityAuthSupportModule`,
 * because token verification also uses it.
 */
@Module({
  imports: [AccessCoreModule],
  controllers: [TokensController],
  providers: [
    GetJwksUseCase,
    IssueAccessTokenUseCase,
    IssueBackofficeTokenUseCase,
    { provide: TokensFacade, useClass: LocalTokensFacade },
  ],
  exports: [TokensFacade],
})
export class TokensModule {}
