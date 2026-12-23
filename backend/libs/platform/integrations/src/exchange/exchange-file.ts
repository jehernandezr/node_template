/** A file in a partner exchange. */
export interface ExchangeFile {
  /** Path inside the exchange, with `/` between folders. */
  readonly path: string;
  readonly size: number;
  readonly modifiedAt: Date;
}
