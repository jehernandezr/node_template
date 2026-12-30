import type { ReportFieldKind } from './report-field-kind.enum.ts';

/** Whether a DIAN submission adds information or replaces an earlier submission. */
export enum SubmissionConcept {
  Insert = 1,
  Replace = 2,
}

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

/** One field of a fixed-width record: its positions, from 1 and inclusive, as the annex numbers them. */
export interface FixedWidthField {
  readonly name: string;
  readonly kind: ReportFieldKind;
  readonly start: number;
  readonly end: number;
  readonly required: boolean;
}

/**
 * One UIAF report sent through SIREL as a fixed-width text file, as its technical annex defines it: the length of every
 * record and the fields of a detail record after its consecutive number.
 */
export interface UiafFormatDefinition {
  readonly name: string;
  readonly recordLength: number;
  readonly fields: readonly FixedWidthField[];
  readonly source: string;
}

/** A submission to the UIAF: the code the UIAF gave the reporting entity and the last day of the reported month. */
export interface UiafSubmission {
  readonly entityCode: string;
  readonly cutoff: string;
}
