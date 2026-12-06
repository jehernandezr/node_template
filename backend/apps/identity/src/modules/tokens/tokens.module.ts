import { Module } from '@nestjs/common';
import { GetJwksUseCase } from './application/use-cases/get-jwks.use-case.js';
import { IssueAccessTokenUseCase } from './application/use-cases/issue-access-token.use-case.js';
import { LocalTokensFacade } from './application/local-tokens.facade.js';
import { TokensFacade } from './application/tokens.facade.js';
import { TokensController } from './handlers/tokens.controller.js';

import { AccessCoreModule } from '../access/access-core.module.js';

/**
 * Signing keys, JWKS and access token issuance. `SigningKeyProvider` is provided by `IdentityAuthSupportModule`,
 * because token verification also uses it.
 */
@Module({
  imports: [AccessCoreModule],
  controllers: [TokensController],
  providers: [
    GetJwksUseCase,
    IssueAccessTokenUseCase,
    { provide: TokensFacade, useClass: LocalTokensFacade },
  ],
  exports: [TokensFacade],
})
export class TokensModule {}
