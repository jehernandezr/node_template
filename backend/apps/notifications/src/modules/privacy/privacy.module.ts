import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { EraseUserNotificationsUseCase } from './application/erase-user-notifications.use-case.ts';
import { PurgeErasedUsersUseCase } from './application/purge-erased-users.use-case.ts';
import { RestoreUserNotificationsUseCase } from './application/restore-user-notifications.use-case.ts';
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
    EraseUserNotificationsUseCase,
    RestoreUserNotificationsUseCase,
    PurgeErasedUsersUseCase,
    PurgeErasedUsersJob,
    PrivacyInternalHandler,
  ],
})
export class PrivacyModule {}
