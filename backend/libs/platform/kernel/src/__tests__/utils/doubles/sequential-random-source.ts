import { FixedRandomSource } from './fixed-random-source.ts';

/**
 * Deterministic random source whose bytes differ on every call, for code that needs distinct secrets or tokens:
 * `bytes` holds the call number, big-endian, at the end of an otherwise zero buffer. `next` cycles through the given
 * values, as `FixedRandomSource` does.
 */
export class SequentialRandomSource extends FixedRandomSource {
  private calls = 0;

  /**
   * The bytes of the next call.
   * @param length Number of bytes.
   * @returns Zero bytes ending in the call number.
   */
  override bytes(length: number): Uint8Array {
    this.calls += 1;
    const out = new Uint8Array(length);
    let rest = this.calls;
    for (let index = length - 1; index >= 0 && rest > 0; index -= 1) {
      out[index] = rest % 256;
      rest = Math.floor(rest / 256);
    }
    return out;
  }
}
