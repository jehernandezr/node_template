import { Injectable } from '@nestjs/common';
import { AppConfig, RootSettings } from '@platform/config';
import type { FilesConfig } from './files.config.ts';

/** The files configuration, injectable in its modules. */
@Injectable()
export class FilesSettings extends RootSettings<FilesConfig> {
  constructor(config: AppConfig) {
    super(config);
  }
}
