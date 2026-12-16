import { Injectable } from '@nestjs/common';
import { AccessTokenInput } from '../domain/access-token-input.ts';
import type { CustomerTokenInput } from '../domain/customer-token-input.ts';
import {
  IssueAccessTokenUseCase,
  IssuedAccessToken,
} from './issue-access-token.use-case.ts';
import { TokensFacade } from './tokens.facade.ts';

/** Signs the access tokens that sessions and API keys hand out, through `IssueAccessToken`. */
@Injectable()
export class LocalTokensFacade extends TokensFacade {
  constructor(private readonly issueToken: IssueAccessTokenUseCase) {
    super();
  }

  override issue(input: AccessTokenInput): Promise<IssuedAccessToken> {
    return this.issueToken.execute(input);
  }

  override async issueCustomer(
    input: CustomerTokenInput,
  ): Promise<IssuedAccessToken> {
    return this.issueToken.issueForCustomer(input);
  }
}
