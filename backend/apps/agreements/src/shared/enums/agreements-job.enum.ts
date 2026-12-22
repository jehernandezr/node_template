/** Agreements' periodic jobs. */
export enum AgreementsJob {
  /** Deletes the acceptance codes that expired more than a day ago, used or not. */
  PurgeExpiredCodes = 'agreements.purge-expired-codes',
}
