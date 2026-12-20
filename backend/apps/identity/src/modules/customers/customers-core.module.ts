import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CustomersFacade } from './application/customers.facade.ts';
import { CustomerPermissions } from './application/customer-permissions.ts';
import { LocalCustomersFacade } from './application/local-customers.facade.ts';
import { CustomerAccountEntity } from './adapters/entities/customer-account.entity.ts';
import { CustomerGrantEntity } from './adapters/entities/customer-grant.entity.ts';
import { CustomerGroupMemberEntity } from './adapters/entities/customer-group-member.entity.ts';
import { CustomerGroupEntity } from './adapters/entities/customer-group.entity.ts';
import { CustomerLoginAccountEntity } from './adapters/entities/customer-login-account.entity.ts';
import { CustomerPermissionEntity } from './adapters/entities/customer-permission.entity.ts';
import { CustomerRuleSetEntity } from './adapters/entities/customer-rule-set.entity.ts';
import { CustomerSocialIdentityEntity } from './adapters/entities/customer-social-identity.entity.ts';
import { TypeOrmCustomerAccessRepository } from './adapters/typeorm-customer-access.repository.ts';
import { TypeOrmCustomerAccountRepository } from './adapters/typeorm-customer-account.repository.ts';
import { TypeOrmCustomerLoginDirectory } from './adapters/typeorm-customer-login-directory.ts';
import { TypeOrmCustomerSocialLinkRepository } from './adapters/typeorm-customer-social-link.repository.ts';
import { CustomerAccessRepository } from './ports/customer-access.repository.ts';
import { CustomerAccountRepository } from './ports/customer-account.repository.ts';
import { CustomerLoginDirectory } from './ports/customer-login-directory.ts';
import { CustomerSocialLinkRepository } from './ports/customer-social-link.repository.ts';

/** The part of `customers` other modules depend on: its facade, and the repositories, login directory and permissions its entry module also uses. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [
        CustomerAccountEntity,
        CustomerPermissionEntity,
        CustomerRuleSetEntity,
        CustomerGroupEntity,
        CustomerGroupMemberEntity,
        CustomerGrantEntity,
        CustomerSocialIdentityEntity,
      ],
    }),
    PersistenceModule.forFeature({
      entities: [CustomerLoginAccountEntity],
      catalog: true,
    }),
  ],
  providers: [
    {
      provide: CustomerAccountRepository,
      useClass: TypeOrmCustomerAccountRepository,
    },
    {
      provide: CustomerAccessRepository,
      useClass: TypeOrmCustomerAccessRepository,
    },
    {
      provide: CustomerLoginDirectory,
      useClass: TypeOrmCustomerLoginDirectory,
    },
    {
      provide: CustomerSocialLinkRepository,
      useClass: TypeOrmCustomerSocialLinkRepository,
    },
    CustomerPermissions,
    { provide: CustomersFacade, useClass: LocalCustomersFacade },
  ],
  exports: [
    CustomerAccountRepository,
    CustomerAccessRepository,
    CustomerLoginDirectory,
    CustomerSocialLinkRepository,
    CustomerPermissions,
    CustomersFacade,
  ],
})
export class CustomersCoreModule {}
