import { Module } from '@nestjs/common';
import { PrivacyInternalOperations } from './handlers/internal/privacy.internal-operations.js';
import { DispatchModule } from '../dispatch/dispatch.module.js';
import { InboxModule } from '../inbox/inbox.module.js';
import { PreferencesModule } from '../preferences/preferences.module.js';

/** Operations over all of a user's data. */
@Module({
  imports: [DispatchModule, InboxModule, PreferencesModule],
  providers: [PrivacyInternalOperations],
})
export class PrivacyModule {}
