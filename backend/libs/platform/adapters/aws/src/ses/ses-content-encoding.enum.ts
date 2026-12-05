/** How the SNS action of an SES receipt rule encodes the raw message in the notification's `content`. */
export enum SesContentEncoding {
  Utf8 = 'UTF8',
  Base64 = 'BASE64',
}
