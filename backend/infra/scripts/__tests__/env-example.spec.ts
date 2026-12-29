import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');

describe('backend/.env.example', () => {
  it('names every variable a service configuration reads', () => {
    const requirements = JSON.parse(
      read('../../terraform/config-requirements.json'),
    ) as { services: Record<string, Record<string, string>> };
    const documented = new Set(
      read('../../../.env.example').match(/\b[A-Z][A-Z0-9_]+\b/g),
    );
    const missing = [
      ...new Set(
        Object.values(requirements.services).flatMap((variables) =>
          Object.keys(variables),
        ),
      ),
    ].filter((name) => !documented.has(name));

    assert.deepEqual(missing.sort(), []);
  });
});
