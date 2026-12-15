import { z } from 'zod';
import { Access, defineRoute, HttpMethod } from '@contracts/platform';
import { IdempotencyKeyPolicy } from '../../idempotency-key-policy.enum.ts';
import { SessionCookieMode } from '../../session-cookie-mode.enum.ts';
import { Endpoint } from '../endpoint.decorator.ts';

const route = (method: HttpMethod, access = Access.authenticated()) =>
  defineRoute({
    id: 'demo.check.run',
    method,
    path: '/v1/check',
    response: z.strictObject({ ok: z.boolean() }),
    access,
    description: 'Route to check the decorator.',
  });

describe('Endpoint and idempotencyKey', () => {
  const idempotent = { idempotencyKey: IdempotencyKeyPolicy.Required };

  it('accepts it on an authenticated route that changes data', () => {
    expect(() => Endpoint(route(HttpMethod.Post), idempotent)).not.toThrow();
  });

  it('refuses it on a public route', () => {
    expect(() =>
      Endpoint(route(HttpMethod.Post, Access.public()), idempotent),
    ).toThrow(/Public route/);
  });

  it('refuses it on a GET route', () => {
    expect(() => Endpoint(route(HttpMethod.Get), idempotent)).toThrow(
      /GET route/,
    );
  });

  it('refuses it with a session cookie', () => {
    expect(() =>
      Endpoint(route(HttpMethod.Post), {
        ...idempotent,
        sessionCookie: SessionCookieMode.Issue,
      }),
    ).toThrow(/session cookie/);
  });
});
