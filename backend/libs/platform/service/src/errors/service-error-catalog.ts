import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { ServiceErrorCode } from './service-error-code.enum.ts';

/** Catalog of the `@platform/service` codes; none of them reaches the client. */
export const serviceErrorCatalog = defineErrorCatalog(ServiceErrorCode, {
  [ServiceErrorCode.InvalidDefinition]: ErrorSpecs.internal(
    500,
    false,
    'The service definition is inconsistent and the process cannot start.',
  ),
  [ServiceErrorCode.ShutdownTimeout]: ErrorSpecs.internal(
    500,
    false,
    'The service did not finish shutting down within the grace period.',
  ),
  [ServiceErrorCode.ShardMoveUnknownShard]: ErrorSpecs.internal(
    500,
    false,
    'The service directory does not know the shard to move.',
  ),
  [ServiceErrorCode.ShardMoveNotMovable]: ErrorSpecs.internal(
    500,
    false,
    'The shard cannot move: a table lacks a primary key or the directory changed during the copy.',
  ),
  [ServiceErrorCode.ShardMoveTimeout]: ErrorSpecs.internal(
    500,
    false,
    'The target copy of the shard did not reach the source in time.',
  ),
  [ServiceErrorCode.ShardMoveMismatch]: ErrorSpecs.internal(
    500,
    false,
    'The target copy of the shard differs from the frozen source.',
  ),
});
