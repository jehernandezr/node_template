import {
  RecordPushReceiptRoute,
  type PushReceiptRequest,
} from '@contracts/notifications';
import { Endpoint, Input, Resource } from '@platform/http/nest';
import { NotificationsResource } from '../../../shared/enums/notifications-resource.enum.ts';
import { RecordPushReceiptUseCase } from '../application/record-push-receipt.use-case.ts';

/** Public route where a device reports the pushes it received and the ones the person opened. */
@Resource(NotificationsResource.Push)
export class PushReceiptsController {
  constructor(private readonly receipts: RecordPushReceiptUseCase) {}

  /**
   * Records a push receipt; an unknown delivery answers the same as a known one.
   * @param input Tenant, user and delivery from the push data, and what happened.
   */
  @Endpoint(RecordPushReceiptRoute)
  async record(@Input() input: PushReceiptRequest): Promise<void> {
    await this.receipts.execute(input);
  }
}
