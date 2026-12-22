import { Injectable } from '@nestjs/common';
import { AppConfig, RootSettings } from '@platform/config';
import type { WebhooksConfig } from './webhooks.config.ts';

/** webhooks' validated, typed configuration, to inject into use cases and adapters instead of `AppConfig`. */
@Injectable()
export class WebhooksSettings extends RootSettings<WebhooksConfig> {
  constructor(config: AppConfig) {
    super(config);
  }
}
