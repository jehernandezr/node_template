import { Global, Module } from '@nestjs/common';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { AgreementChecker } from '../agreement-checker.ts';
import { RpcAgreementChecker } from '../rpc-agreement-checker.ts';
import { AgreementsGuard } from './agreements.guard.ts';

/**
 * Agreements checks for `@RequiresAgreements` and for the use cases that need an acceptance. The service declares the
 * agreements contract among its peers, its URL in `INTERNAL_API_BASE_URLS` and `agreementsGateErrorCatalog` among its
 * error catalogs.
 */
@Global()
@Module({
  providers: [
    {
      provide: AgreementChecker,
      useFactory: (client: InternalClient, ids: IdGenerator) =>
        new RpcAgreementChecker(client, ids),
      inject: [InternalClient, IdGenerator],
    },
    AgreementsGuard,
  ],
  exports: [AgreementChecker, AgreementsGuard],
})
export class AgreementsGateModule {}
