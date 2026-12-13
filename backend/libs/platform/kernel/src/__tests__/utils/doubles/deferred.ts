/** Promise that the test resolves or rejects from outside, to control the order of operations. */
export class Deferred<T> {
  readonly promise: Promise<T>;
  private resolver!: (value: T) => void;
  private rejecter!: (reason: unknown) => void;

  constructor() {
    this.promise = new Promise<T>((resolve, reject) => {
      this.resolver = resolve;
      this.rejecter = reject;
    });
  }

  /**
   * Fulfils the promise.
   *
   * @param value Value the promise resolves to.
   */
  resolve(value: T): void {
    this.resolver(value);
  }

  /**
   * Rejects the promise.
   *
   * @param reason Reason the promise rejects with.
   */
  reject(reason: unknown): void {
    this.rejecter(reason);
  }
}
