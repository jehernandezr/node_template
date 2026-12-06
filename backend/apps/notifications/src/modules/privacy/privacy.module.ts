import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.js';
import { EraseUserNotificationsUseCase } from './application/use-cases/erase-user-notifications.use-case.js';
import { PurgeErasedUsersUseCase } from './application/use-cases/purge-erased-users.use-case.js';
import { RestoreUserNotificationsUseCase } from './application/use-cases/restore-user-notifications.use-case.js';
import { PrivacyInternalHandler } from './handlers/privacy.internal.js';
import { PurgeErasedUsersJob } from './handlers/purge-erased-users.job.js';
import { DispatchModule } from '../dispatch/dispatch.module.js';
import { InboxModule } from '../inbox/inbox.module.js';
import { PreferencesModule } from '../preferences/preferences.module.js';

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
