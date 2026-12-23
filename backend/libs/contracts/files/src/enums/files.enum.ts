/**
 * Lifecycle of a file: the intent waits for the upload; an upload of the declared size and type waits for its
 * malware scan, and is then accepted or rejected.
 */
export enum FileStatus {
  PendingUpload = 'pending_upload',
  Scanning = 'scanning',
  Ready = 'ready',
  Rejected = 'rejected',
}

/** Why a file was rejected. */
export enum FileRejection {
  /** The upload does not have the declared size, type or checksum. */
  Mismatch = 'mismatch',
  /** The malware scan found a threat, or could not check the bytes. */
  Malware = 'malware',
}

/**
 * Kind of legal record a stored document is, which sets how long it is locked (`RecordRetentionYears`).
 */
export enum RecordClass {
  /** A book of accounts: journal, ledger, balances. */
  AccountingBook = 'accounting_book',
  /** A support of an accounting entry: an invoice, a receipt, a settlement report. */
  AccountingSupport = 'accounting_support',
  /** A tax return and the proofs behind it. */
  TaxRecord = 'tax_record',
  /** The evidence of an acceptance or a signature of an agreement. */
  AgreementEvidence = 'agreement_evidence',
}
