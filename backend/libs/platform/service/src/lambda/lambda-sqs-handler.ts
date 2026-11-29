import type { SqsBatchResponse, SqsLambdaEvent } from '@platform/adapters-aws';

/** What `lambda.ts` exports as `consumer`: handles a batch of its queue and reports the messages that must come back. */
export type LambdaSqsHandler = (
  event: SqsLambdaEvent,
) => Promise<SqsBatchResponse>;
