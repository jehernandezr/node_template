import type { DianStatus } from '../documents/dian-status.enum.ts';
import type { ElectronicDocumentType } from '../documents/electronic-document-type.enum.ts';

/** What the provider answers about a document: its unique code, the DIAN status and DIAN's messages. */
export interface Submission {
  readonly type: ElectronicDocumentType;
  readonly number: string;
  readonly code: string;
  readonly status: DianStatus;
  readonly messages: readonly string[];
}
