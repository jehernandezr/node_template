/** The terms and the personal data policy a customer must accept before paying, with the tokens that prove it. */
export interface WompiTerms {
  readonly termsToken: string;
  readonly termsUrl: string;
  readonly personalDataToken: string;
  readonly personalDataUrl: string;
}
