import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CustomersFacade } from './application/customers.facade.ts';
import { LocalCustomersFacade } from './application/local-customers.facade.ts';
import { CustomerAccountEntity } from './adapters/entities/customer-account.entity.ts';
import { TypeOrmCustomerAccountRepository } from './adapters/typeorm-customer-account.repository.ts';
import { CustomerAccountRepository } from './ports/customer-account.repository.ts';

/** The part of `customers` other modules depend on: its facade and the account repository its entry module also uses. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [CustomerAccountEntity],
    }),
  ],
  providers: [
    {
      provide: CustomerAccountRepository,
      useClass: TypeOrmCustomerAccountRepository,
    },
    { provide: CustomersFacade, useClass: LocalCustomersFacade },
  ],
  exports: [CustomerAccountRepository, CustomersFacade],
})
export class CustomersCoreModule {}
