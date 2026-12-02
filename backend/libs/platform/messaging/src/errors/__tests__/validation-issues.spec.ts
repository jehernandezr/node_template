import { z } from 'zod';
import { ValidationIssues } from '../validation-issues.js';

describe('ValidationIssues', () => {
  it('names each issue by its path and code and leaves out the input', () => {
    const parsed = z
      .strictObject({
        user: z.object({ email: z.email() }),
        amount: z.number().max(3),
      })
      .safeParse({
        user: { email: 'person-at-example' },
        amount: 99,
        'chosen-by-sender': 'value-of-sender',
      });

    if (parsed.success) throw new Error('the payload should be invalid');
    const text = ValidationIssues.describe(parsed.error);

    expect(text).toBe(
      'user.email: invalid_format; amount: too_big; (root): unrecognized_keys',
    );
    expect(text).not.toMatch(/person-at-example|99|chosen-by-sender/);
  });
});
