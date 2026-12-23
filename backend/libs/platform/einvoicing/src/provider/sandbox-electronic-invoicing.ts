import type { DianEnvironment } from '../documents/dian-environment.enum.ts';
import { DianStatus } from '../documents/dian-status.enum.ts';
import type { ElectronicDocumentType } from '../documents/electronic-document-type.enum.ts';
import type { ElectronicDocument } from '../documents/electronic-document.ts';
import { ElectronicDocuments } from '../documents/electronic-documents.ts';
import type { IssuerCredentials } from '../documents/issuer-credentials.ts';
import { EInvoicingError } from '../errors/einvoicing-error.ts';
import { ElectronicInvoicing } from './electronic-invoicing.ts';
import type { Submission } from './submission.ts';

/**
 * Local `ElectronicInvoicing` that stands in for a provider and DIAN: it computes the unique code as DIAN does and
 * accepts a document at once, except a correction whose referenced document it never accepted, which it rejects as
 * DIAN would. It keeps its submissions in memory.
 */
export class SandboxElectronicInvoicing extends ElectronicInvoicing {
  private readonly submissions = new Map<string, Submission>();

  constructor(
    private readonly credentials: IssuerCredentials,
    private readonly environment: DianEnvironment,
  ) {
    super();
  }

  override async submit(document: ElectronicDocument): Promise<Submission> {
    ElectronicDocuments.check(document);
    const code = ElectronicDocuments.code(
      document,
      this.credentials,
      this.environment,
    );
    const key = SandboxElectronicInvoicing.keyOf(
      document.type,
      document.number,
    );
    const previous = this.submissions.get(key);
    if (previous !== undefined) {
      if (previous.code !== code) {
        throw EInvoicingError.documentConflict(document.number);
      }
      return previous;
    }
    const messages = this.referenceProblems(document);
    const submission: Submission = {
      type: document.type,
      number: document.number,
      code,
      status: messages.length === 0 ? DianStatus.Accepted : DianStatus.Rejected,
      messages,
    };
    this.submissions.set(key, submission);
    return submission;
  }

  override async find(
    type: ElectronicDocumentType,
    number: string,
  ): Promise<Submission | null> {
    return (
      this.submissions.get(SandboxElectronicInvoicing.keyOf(type, number)) ??
      null
    );
  }

  private referenceProblems(document: ElectronicDocument): string[] {
    const reference = document.reference;
    if (reference === null) {
      return [];
    }
    const accepted = [...this.submissions.values()].some(
      (submission) =>
        submission.status === DianStatus.Accepted &&
        submission.number === reference.number &&
        submission.code === reference.code,
    );
    return accepted
      ? []
      : [`referenced document ${reference.number} is not accepted by DIAN`];
  }

  private static keyOf(type: ElectronicDocumentType, number: string): string {
    return `${type}:${number}`;
  }
}
