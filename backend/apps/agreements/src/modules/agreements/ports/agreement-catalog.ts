import type { Agreement } from '../domain/agreement.ts';
import type { AgreementVersion } from '../domain/agreement-version.ts';

/** The agreements and their versions, in the service catalog: they are the same for every tenant. */
export abstract class AgreementCatalog {
  /**
   * Every agreement with its versions.
   * @returns The agreements, by key.
   */
  abstract all(): Promise<readonly Agreement[]>;

  /**
   * The agreement under a key.
   * @param key Stable key.
   * @returns The agreement, or `null`.
   */
  abstract byKey(key: string): Promise<Agreement | null>;

  /**
   * Finds an agreement by its id, as a withdrawal names it.
   * @param agreementId Agreement id.
   * @returns The agreement, or `null`.
   */
  abstract byId(agreementId: string): Promise<Agreement | null>;

  /**
   * The agreement that holds a version.
   * @param versionId Version id.
   * @returns The agreement, or `null`.
   */
  abstract byVersion(versionId: string): Promise<Agreement | null>;

  /**
   * Stores a version, and its agreement when it is the first one.
   * @param agreement Agreement the version belongs to.
   * @param version New version.
   */
  abstract add(agreement: Agreement, version: AgreementVersion): Promise<void>;
}
