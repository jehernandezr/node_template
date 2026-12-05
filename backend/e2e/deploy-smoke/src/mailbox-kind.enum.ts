/** The test mailbox a run reads its emails from: the `SMOKE_MAILBOX` values. */
export enum MailboxKind {
  Mailpit = 'mailpit',
  SesSqs = 'ses-sqs',
  MotoSes = 'moto-ses',
}
