/** What `ContractOutputInterceptor` does with a response that breaks the schema of its route. */
export enum ContractOutputMode {
  /** The response becomes a server error, `PLATFORM.INTERNAL.UNEXPECTED`. */
  Enforce = 'enforce',
  /** The response goes out as it is; the violation is logged and counted. */
  Report = 'report',
  /** Responses are not checked. */
  Off = 'off',
}
