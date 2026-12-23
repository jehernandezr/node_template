/** How a field of a partner record is written. */
export enum FieldKind {
  /** Free text: left-aligned and padded with spaces in a fixed-width record. */
  Text = 'text',
  /** A non-negative whole number: right-aligned and padded with zeros in a fixed-width record. */
  Digits = 'digits',
  /** A signed amount in minor units, its sign as a leading `-` in delimited records and a trailing `+` or `-` in fixed-width ones. */
  Amount = 'amount',
  /** A day, `YYYY-MM-DD` in the record value and `YYYYMMDD` on the wire. */
  Date = 'date',
}
