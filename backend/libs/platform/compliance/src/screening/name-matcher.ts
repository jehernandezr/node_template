/**
 * Scores how much two names resemble each other, from 0 to 1, the way a screening needs: accents, case, punctuation
 * and word order do not count, each word is compared with Jaro-Winkler so typos and transliterations still score high,
 * and a name that holds only some words of the other (two surnames against one) scores a little lower.
 */
export class NameMatcher {
  private static readonly PREFIX_WEIGHT = 0.1;
  private static readonly MAX_PREFIX = 4;
  private static readonly SINGLE_WORD_FACTOR = 0.8;

  /**
   * Turns a name into its comparable words: without accents or punctuation, in lower case.
   * @param name The name as written.
   * @returns Its words, in order.
   */
  static wordsOf(name: string): readonly string[] {
    return name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .split(' ')
      .filter((word) => word.length > 0);
  }

  /**
   * Turns a document number into its comparable form: letters and digits only, in upper case.
   * @param documentNumber The number as written.
   * @returns The comparable number.
   */
  static documentOf(documentNumber: string): string {
    return documentNumber.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();
  }

  /**
   * Scores two names. Each word of the shorter name takes the most similar unused word of the longer one; the score
   * is their mean similarity, lowered by up to 15 % for the words the shorter name lacks.
   * @param first A name.
   * @param second The other name.
   * @returns 1 for the same words in any order, 0 for nothing in common.
   */
  static score(first: string, second: string): number {
    const a = NameMatcher.wordsOf(first);
    const b = NameMatcher.wordsOf(second);
    if (a.length === 0 || b.length === 0) {
      return 0;
    }
    const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
    const unused = [...longer];
    let total = 0;
    for (const word of shorter) {
      let best = 0;
      let bestIndex = -1;
      unused.forEach((candidate, index) => {
        const similarity = NameMatcher.jaroWinkler(word, candidate);
        if (similarity > best) {
          best = similarity;
          bestIndex = index;
        }
      });
      if (bestIndex >= 0) {
        unused.splice(bestIndex, 1);
      }
      total += best;
    }
    const coverage = shorter.length / longer.length;
    const score = (total / shorter.length) * (0.85 + 0.15 * coverage);
    return shorter.length === 1 && longer.length > 1
      ? score * NameMatcher.SINGLE_WORD_FACTOR
      : score;
  }

  private static jaroWinkler(a: string, b: string): number {
    if (a === b) {
      return 1;
    }
    const jaro = NameMatcher.jaro(a, b);
    let prefix = 0;
    while (
      prefix < Math.min(NameMatcher.MAX_PREFIX, a.length, b.length) &&
      a[prefix] === b[prefix]
    ) {
      prefix += 1;
    }
    return jaro + prefix * NameMatcher.PREFIX_WEIGHT * (1 - jaro);
  }

  private static jaro(a: string, b: string): number {
    const window = Math.max(
      0,
      Math.floor(Math.max(a.length, b.length) / 2) - 1,
    );
    const matchedA = new Array<boolean>(a.length).fill(false);
    const matchedB = new Array<boolean>(b.length).fill(false);
    let matches = 0;
    for (let i = 0; i < a.length; i += 1) {
      const from = Math.max(0, i - window);
      const to = Math.min(b.length - 1, i + window);
      for (let j = from; j <= to; j += 1) {
        if (!matchedB[j] && a[i] === b[j]) {
          matchedA[i] = true;
          matchedB[j] = true;
          matches += 1;
          break;
        }
      }
    }
    if (matches === 0) {
      return 0;
    }
    let transpositions = 0;
    let k = 0;
    for (let i = 0; i < a.length; i += 1) {
      if (!matchedA[i]) {
        continue;
      }
      while (!matchedB[k]) {
        k += 1;
      }
      if (a[i] !== b[k]) {
        transpositions += 1;
      }
      k += 1;
    }
    return (
      (matches / a.length +
        matches / b.length +
        (matches - transpositions / 2) / matches) /
      3
    );
  }
}
