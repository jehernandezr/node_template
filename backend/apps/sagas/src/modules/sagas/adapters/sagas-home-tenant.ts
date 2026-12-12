import { Injectable } from '@nestjs/common';
import { SagaHomeTenant } from '@platform/adapters-postgres';
import { SagasSettings } from '../../../sagas.settings.ts';

/** The home tenant of the saga log: the region's platform tenant from `SAGAS_HOME_TENANT_ID`. */
@Injectable()
export class SagasHomeTenant extends SagaHomeTenant {
  readonly tenantId: string;

  constructor(settings: SagasSettings) {
    super();
    this.tenantId = settings.values.SAGAS_HOME_TENANT_ID;
  }
}
