import type {
  AgreementList,
  AgreementVersionView,
  PublishAgreementVersionInput,
} from '@contracts/agreements';

/** The agreements the agreements service keeps, read and extended on behalf of an operator. */
export abstract class AgreementsCatalog {
  /**
   * Every agreement with its versions.
   * @returns The agreements.
   */
  abstract list(): Promise<AgreementList>;

  /**
   * Publishes a version of an agreement, creating the agreement on its first one.
   * @param input The agreement and its new version.
   * @returns The published version.
   */
  abstract publish(
    input: PublishAgreementVersionInput,
  ): Promise<AgreementVersionView>;
}
