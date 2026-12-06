import type { QueryRunner } from 'typeorm';

/** The open session a transaction bound to on its first statement. */
export interface TransactionSession {
  /** Logical shard the session lives on. */
  readonly shard: string;
  /** Connection with the transaction open. */
  readonly runner: QueryRunner;
  /** Tenant whose relocation fence lock the session holds, if the transaction writes through the fence. */
  readonly admittedTenant?: string;
}
