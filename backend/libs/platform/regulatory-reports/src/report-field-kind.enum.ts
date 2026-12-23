/**
 * Kind of value a report field holds. A decimal is pesos or a currency with two decimals after a point; a date is
 * YYYY-MM-DD.
 */
export enum ReportFieldKind {
  Code = 'code',
  Text = 'text',
  Amount = 'amount',
  Decimal = 'decimal',
  Date = 'date',
}
