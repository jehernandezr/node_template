import type {
  ProcessedMessage,
  ProcessedMessageStore,
} from '@platform/messaging';
import { TypeOrmIdempotencyStore } from './typeorm-idempotency-store.ts';

/**
 * TypeORM adapter of the `ProcessedMessageStore` port of `@platform/messaging` on `processed_messages`. It has the
 * same semantics as `InMemoryProcessedMessageStore`: owned claims (token and lease), `in-progress` while another
 * handler runs, `complete` and `release` only with the current token. Inside an open transaction `complete` is
 * saved together with the effects. It is the idempotency store over a `ClaimTable` built with `ProcessedMessageEntity`.
 */
export class TypeOrmProcessedMessageStore
  extends TypeOrmIdempotencyStore<ProcessedMessage>
  implements ProcessedMessageStore {}
