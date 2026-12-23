/** Kinds of personal data the redactor replaces, named in the placeholder, such as `[EMAIL_1]`. */
export enum PiiKind {
  Email = 'EMAIL',
  Phone = 'PHONE',
  CardNumber = 'CARD',
  IdentityNumber = 'ID',
}
