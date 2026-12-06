import { Global, Module } from '@nestjs/common';
import {
  ValkeyCommandExecutor,
  ValkeyKeyspace,
} from '@platform/adapters-valkey';
import { EphemeralStore } from './ephemeral-store.ts';
import { ValkeyEphemeralStore } from './valkey-ephemeral-store.ts';

/** Short-lived identity data in Valkey. */
@Global()
@Module({
  providers: [
    {
      provide: EphemeralStore,
      useFactory: (executor: ValkeyCommandExecutor, keyspace: ValkeyKeyspace) =>
        new ValkeyEphemeralStore(executor, keyspace),
      inject: [ValkeyCommandExecutor, ValkeyKeyspace],
    },
  ],
  exports: [EphemeralStore],
})
export class IdentityEphemeralModule {}
