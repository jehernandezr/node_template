import type { FieldKind } from './field-kind.enum.ts';

/** One field of a partner record. */
export interface FieldSpec {
  readonly name: string;
  readonly kind: FieldKind;
  /** Characters the field takes in a fixed-width record; a delimited record ignores it. */
  readonly length: number;
}

/** A record as the codecs read and write it: each field by name, a number for digits and amounts, text otherwise. */
export type PartnerRecord = Readonly<Record<string, string | number>>;
