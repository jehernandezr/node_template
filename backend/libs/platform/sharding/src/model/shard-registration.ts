import type { ShardRegistrationOutcome } from './shard-registration-outcome.enum.js';

/** Result of registering one logical shard on the instance its deployment declares. */
export interface ShardRegistration {
  readonly logicalShard: string;
  /** Instance the deployment declares for the shard. */
  readonly declared: string;
  /** Instance the directory holds after the registration. */
  readonly stored: string;
  readonly outcome: ShardRegistrationOutcome;
}
