import type { RouteEvents } from '../../../route-event-stream.ts';
import { RateLimitTier } from '../../../rate-limit-tier.enum.ts';
import { Endpoint } from '../../endpoint.decorator.ts';
import { Events } from '../../events.decorator.ts';
import { Input } from '../../input.decorator.ts';
import { Resource } from '../../resource.decorator.ts';
import { DemoConflictError } from './demo-conflict.error.ts';
import { DraftRoute } from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Route that streams its progress: each word, then the count; the word `conflict` fails, `42` breaks the schema. */
@Resource(DemoResource.Drafts)
export class DraftsController {
  @Endpoint(DraftRoute, { rateLimit: RateLimitTier.Standard })
  draft(
    @Input() input: { text: string },
    @Events() events: RouteEvents<{ word: string | number }> | null,
  ): { words: number } {
    const words = input.text.split(' ');
    for (const word of words) {
      if (word === 'conflict') {
        throw new DemoConflictError('drafts conflict');
      }
      events?.send({ word: word === '42' ? 42 : word });
    }
    return { words: words.length };
  }
}
