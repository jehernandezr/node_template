/** Error data that can reach the client in `ProblemDetails.details`, if its code declares it. */
export enum ProblemDetailKey {
  /** Keys of the blocking agreements still to accept, comma separated. */
  Agreements = 'agreements',
  ApiBaseUrl = 'apiBaseUrl',
  Region = 'region',
}
