import type { PiiKind } from './pii-kind.enum.ts';

/**
 * The placeholders of one conversation: the same value always gets the same placeholder, numbered by kind in the order
 * the values appear, so a conversation scanned again from its start gets the same ones.
 */
export class RedactionSession {
  private readonly byValue = new Map<string, string>();
  private readonly byPlaceholder = new Map<string, string>();
  private readonly counts = new Map<PiiKind, number>();

  /**
   * Gives the placeholder of a value, creating it the first time.
   * @param kind Kind of personal data.
   * @param value The value as written.
   * @returns The placeholder, such as `[EMAIL_1]`.
   */
  placeholderOf(kind: PiiKind, value: string): string {
    const known = this.byValue.get(`${kind}:${value}`);
    if (known !== undefined) {
      return known;
    }
    const count = (this.counts.get(kind) ?? 0) + 1;
    this.counts.set(kind, count);
    const placeholder = `[${kind}_${count}]`;
    this.byValue.set(`${kind}:${value}`, placeholder);
    this.byPlaceholder.set(placeholder, value);
    return placeholder;
  }

  /**
   * Puts the values back in a text the model wrote; a placeholder this session did not create stays as it is.
   * @param text Text with placeholders.
   * @returns The text with the values.
   */
  restore(text: string): string {
    return text.replace(
      /\[[A-Z]+_\d+\]/g,
      (placeholder) => this.byPlaceholder.get(placeholder) ?? placeholder,
    );
  }

  /** How many distinct values the session replaced. */
  get size(): number {
    return this.byPlaceholder.size;
  }
}
