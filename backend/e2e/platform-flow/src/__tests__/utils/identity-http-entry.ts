import {
  IdentityTestApp,
  MemoryIdentityMailer,
  type IdentityEntry,
} from '@apps/identity/test-utils';
import { HttpTestClient, ViewerAddress } from '@platform/http/test-utils';
import { Clock } from '@platform/kernel';
import type { PlatformNode } from './platform-node.ts';

/** Identity seen from outside, as in its own tests: behind CloudFront and with in-memory email. */
export class IdentityHttpEntry implements IdentityEntry {
  /** The clock of the running identity node. */
  readonly clock: Clock = { now: () => this.identity.get(Clock).now() };

  constructor(private readonly identity: PlatformNode) {}

  client(ip = IdentityTestApp.DEFAULT_IP): HttpTestClient {
    return new HttpTestClient(
      this.identity.baseUrl(),
      ViewerAddress.headers(ip),
    );
  }

  nativeClient(ip = IdentityTestApp.DEFAULT_IP): HttpTestClient {
    return this.client(ip).withHeaders({ 'X-Session-Transport': 'bearer' });
  }

  mailer(): MemoryIdentityMailer {
    return this.identity.get(MemoryIdentityMailer);
  }
}
