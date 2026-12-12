import { Injectable } from '@nestjs/common';
import { AppConfig, RootSettings } from '@platform/config';
import type { SagasConfig } from './sagas.config.ts';

/** The validated, typed configuration of sagas, to inject instead of `AppConfig`. */
@Injectable()
export class SagasSettings extends RootSettings<SagasConfig> {
  constructor(config: AppConfig) {
    super(config);
  }
}
