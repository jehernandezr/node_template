/**
 * What DIAN gives an issuer to sign the unique codes of its documents: the technical key of its numbering resolution
 * (invoices) and the PIN of its software (every other document).
 */
export interface IssuerCredentials {
  readonly technicalKey: string;
  readonly softwarePin: string;
}
