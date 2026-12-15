import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { PurgeErasedUsersUseCase } from './application/purge-erased-users.use-case.ts';
import { PrivacyInternalHandler } from './handlers/privacy.internal.ts';
import { PurgeErasedUsersJob } from './handlers/purge-erased-users.job.ts';
import { DispatchModule } from '../dispatch/dispatch.module.ts';
import { InboxModule } from '../inbox/inbox.module.ts';
import { PreferencesModule } from '../preferences/preferences.module.ts';

/** Calls over all of a user's data. */
@Module({
  imports: [DispatchModule, InboxModule, PreferencesModule],
  providers: [
    NotificationsSettings,
    PurgeErasedUsersUseCase,
    PurgeErasedUsersJob,
    PrivacyInternalHandler,
  ],
})
export class PrivacyModule {}
