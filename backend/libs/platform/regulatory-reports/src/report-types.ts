import type { ReportFieldKind } from './report-field-kind.enum.ts';
import type { SubmissionConcept } from './submission-concept.enum.ts';

/**
 * One field of a report row. A code is digits, kept with its leading zeros (DANE codes); an amount is a whole number of
 * pesos, positive or zero; a text is Latin-1, with a minimum length when the annex sets one.
 */
export interface ReportField {
  readonly name: string;
  readonly kind: ReportFieldKind;
  readonly maxLength: number;
  readonly minLength?: number;
  readonly required: boolean;
}

/**
 * One version of a DIAN exogenous information format, as its technical annex defines it, and the reported years it
 * covers.
 */
export interface DianFormatDefinition {
  readonly format: number;
  readonly version: number;
  readonly firstYear: number;
  readonly lastYear: number | null;
  readonly element: string;
  readonly fields: readonly ReportField[];
  readonly keyFields: readonly string[];
  readonly totalFields: readonly string[];
  readonly maxRecords: number;
  readonly source: string;
}

/** A row of a report: values by field name; null or absent when the field is not filled. */
export type ReportRow = Readonly<Record<string, string | number | null>>;

/** A submission of a report: its consecutive number in the year, when it is sent and the period it covers. */
export interface DianSubmission {
  readonly concept: SubmissionConcept;
  readonly number: number;
  readonly sentAt: Date;
  readonly periodStart: string;
  readonly periodEnd: string;
}

/** A generated file, ready for the DIAN portal: its name, its media type and its bytes. */
export interface ReportFile {
  readonly fileName: string;
  readonly contentType: string;
  readonly content: Buffer;
  readonly records: number;
}
