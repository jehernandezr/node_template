import { Module } from '@nestjs/common';
import { GetJwksQuery } from './application/queries/get-jwks.query.js';
import { IssueAccessTokenUseCase } from './application/use-cases/issue-access-token.use-case.js';
import { LocalTokensFacade } from './application/local-tokens.facade.js';
import { TokensFacade } from './application/tokens.facade.js';
import { TokensController } from './handlers/http/tokens.controller.js';

import { AccessCoreModule } from '../access/access-core.module.js';

/**
 * Signing keys, JWKS and access token issuance. `SigningKeyProvider` is provided by `IdentityAuthSupportModule`,
 * because token verification also uses it.
 */
@Module({
  imports: [AccessCoreModule],
  controllers: [TokensController],
  providers: [
    GetJwksQuery,
    IssueAccessTokenUseCase,
    { provide: TokensFacade, useClass: LocalTokensFacade },
  ],
  exports: [TokensFacade],
})
export class TokensModule {}
