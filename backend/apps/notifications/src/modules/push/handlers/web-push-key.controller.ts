import { GetWebPushKeyRoute, type WebPushKey } from '@contracts/notifications';
import { Endpoint, Resource } from '@platform/http/nest';
import { NotificationsResource } from '../../../shared/enums/notifications-resource.enum.ts';
import { PushFacade } from '../application/push.facade.ts';

/** Public route where the web app reads the key it subscribes to push with. */
@Resource(NotificationsResource.Push)
export class WebPushKeyController {
  constructor(private readonly push: PushFacade) {}

  /**
   * The VAPID public key of the configured Web Push sender.
   * @returns The key, or null when push does not reach browsers.
   */
  @Endpoint(GetWebPushKeyRoute)
  webKey(): WebPushKey {
    return { publicKey: this.push.webPushKey() };
  }
}
