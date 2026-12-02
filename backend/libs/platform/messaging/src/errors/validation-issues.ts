import type { z } from 'zod';

/**
 * Describes a failed schema check by field path and issue code only. A zod message can quote the input, a refinement
 * can put it in its own message and an unknown key carries the name the sender chose, so neither the dead-letter
 * attribute nor a log receives that text.
 */
export class ValidationIssues {
  /** The path of an issue about the whole value. */
  static readonly ROOT = '(root)';

  /**
   * Lists the issues of a failed parse.
   * @param error The error of `safeParse`.
   * @returns `path: code` per issue, joined by `; `.
   */
  static describe(error: z.ZodError): string {
    return error.issues
      .map(
        (issue) =>
          `${issue.path.length === 0 ? ValidationIssues.ROOT : issue.path.map(String).join('.')}: ${issue.code}`,
      )
      .join('; ');
  }
}
