import { PiiKind } from './pii-kind.enum.ts';
import type { RedactionSession } from './redaction-session.ts';

interface Finding {
  readonly kind: PiiKind;
  readonly start: number;
  readonly end: number;
}

/**
 * Finds personal data in text sent to a model and replaces it with placeholders: emails, phone numbers in
 * international form or Colombian mobiles, card numbers that pass the Luhn check, and identity numbers after their
 * label (such as CC or NIT, in Spanish or English). A bare number is not an identity number, so amounts and codes
 * stay. It lowers what a provider sees; it is not a guarantee, and names and addresses are not detected.
 */
export class PiiRedactor {
  private static readonly EMAIL =
    /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;
  private static readonly PHONE =
    /(?<![\p{L}\p{N}])(?:\+\d{1,3}[\s.-]?)?(?:\(?3\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4})(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])\+\d{1,3}(?:[\s.-]?\d){7,13}(?![\p{L}\p{N}])/gu;
  private static readonly CARD = /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g;
  private static readonly IDENTITY =
    /(?:\bc\.?\s?c\.?|\bc[eé]dula(?:\s+de\s+ciudadan[ií]a)?|\bnit|\bdocumento|\bdoc\.?|\bpasaporte|\bpassport|\bid)\s*(?:no\.?|n[°º.]|#|:)?\s*([\d][\d.\s-]{4,18}\d)/giu;

  /**
   * Replaces the personal data of a text with the session's placeholders.
   * @param text The text.
   * @param session The conversation's placeholders.
   * @returns The text without the values it found.
   */
  redact(text: string, session: RedactionSession): string {
    const findings = PiiRedactor.findingsOf(text);
    let result = '';
    let at = 0;
    for (const finding of findings) {
      result +=
        text.slice(at, finding.start) +
        session.placeholderOf(
          finding.kind,
          text.slice(finding.start, finding.end),
        );
      at = finding.end;
    }
    return result + text.slice(at);
  }

  private static findingsOf(text: string): readonly Finding[] {
    const found: Finding[] = [];
    for (const match of text.matchAll(PiiRedactor.EMAIL)) {
      found.push(PiiRedactor.finding(PiiKind.Email, match.index, match[0]));
    }
    for (const match of text.matchAll(PiiRedactor.IDENTITY)) {
      const number = match[1] ?? '';
      const start = match.index + match[0].length - number.length;
      found.push({
        kind: PiiKind.IdentityNumber,
        start,
        end: start + number.length,
      });
    }
    for (const match of text.matchAll(PiiRedactor.CARD)) {
      if (PiiRedactor.luhn(match[0].replace(/\D/g, ''))) {
        found.push(
          PiiRedactor.finding(PiiKind.CardNumber, match.index, match[0]),
        );
      }
    }
    for (const match of text.matchAll(PiiRedactor.PHONE)) {
      found.push(PiiRedactor.finding(PiiKind.Phone, match.index, match[0]));
    }
    const kept: Finding[] = [];
    for (const finding of found.sort((a, b) => a.start - b.start)) {
      const last = kept[kept.length - 1];
      if (last === undefined || finding.start >= last.end) {
        kept.push(finding);
      }
    }
    return kept;
  }

  private static finding(kind: PiiKind, start: number, value: string): Finding {
    return { kind, start, end: start + value.length };
  }

  private static luhn(digits: string): boolean {
    let sum = 0;
    for (let index = 0; index < digits.length; index += 1) {
      let digit = Number(digits[digits.length - 1 - index]);
      if (index % 2 === 1) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      sum += digit;
    }
    return digits.length >= 13 && sum % 10 === 0;
  }
}
