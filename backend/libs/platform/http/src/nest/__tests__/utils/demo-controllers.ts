import { ClientAddressController } from './client-address.controller.ts';
import { DraftsController } from './drafts.controller.ts';
import { ErrorsController } from './errors.controller.ts';
import { GatewayEventsController } from './gateway-events.controller.ts';
import { HealthLikeController } from './health-like.controller.ts';
import { ItemsController } from './items.controller.ts';
import { MeController } from './me.controller.ts';
import { PaymentsController } from './payments.controller.ts';
import { RawEchoController } from './raw-echo.controller.ts';
import { SessionController } from './session.controller.ts';
import { UnavailableController } from './unavailable.controller.ts';

/** Every controller of the demo contract: the test app refuses to start unless each route has a handler. */
export const DEMO_CONTROLLERS = [
  ItemsController,
  MeController,
  SessionController,
  ErrorsController,
  HealthLikeController,
  UnavailableController,
  ClientAddressController,
  PaymentsController,
  RawEchoController,
  GatewayEventsController,
  DraftsController,
];
