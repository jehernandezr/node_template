/** Kinds of electronic document, valued with the DIAN type code each one is sent with. */
export enum ElectronicDocumentType {
  Invoice = '01',
  ExportInvoice = '02',
  ContingencyInvoice = '03',
  SupportDocument = '05',
  PosEquivalent = '20',
  CreditNote = '91',
  DebitNote = '92',
  SupportAdjustment = '95',
  Payroll = '102',
  PayrollAdjustment = '103',
}
