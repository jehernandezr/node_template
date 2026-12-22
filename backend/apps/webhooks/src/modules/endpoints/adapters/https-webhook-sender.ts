import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { request } from 'node:https';
import type { LookupFunction } from 'node:net';
import { Injectable } from '@nestjs/common';
import { DurationMs } from '@platform/kernel';
import { EndpointUrlPolicy } from '../domain/endpoint-url-policy.ts';
import {
  WebhookSender,
  type WebhookRequest,
  type WebhookResponse,
} from '../ports/webhook-sender.ts';

/**
 * `WebhookSender` over `node:https`. The socket resolves the host through `lookupOf`, which refuses the connection
 * when any resolved address is not public, so the address checked is the one connected to. A host written as an IP
 * literal is checked before the request. Redirects are not followed, the answer body is discarded and an attempt
 * gives up after `TIMEOUT_MS`.
 */
@Injectable()
export class HttpsWebhookSender extends WebhookSender {
  static readonly TIMEOUT_MS = 15 * DurationMs.Second;
  static readonly USER_AGENT = 'node-template-webhooks/1';

  override post(webhook: WebhookRequest): Promise<WebhookResponse> {
    const url = new URL(webhook.url);
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (/^[\d.]+$|:/.test(host) && !EndpointUrlPolicy.isPublicAddress(host)) {
      return Promise.resolve({ status: null, error: 'address not allowed' });
    }
    return new Promise((resolve) => {
      const outgoing = request(
        url,
        {
          method: 'POST',
          headers: {
            ...webhook.headers,
            'content-type': 'application/json',
            'user-agent': HttpsWebhookSender.USER_AGENT,
          },
          lookup: HttpsWebhookSender.lookupOf((hostname, callback) =>
            dnsLookup(hostname, { all: true }, callback),
          ),
          timeout: HttpsWebhookSender.TIMEOUT_MS,
        },
        (response) => {
          response.resume();
          resolve({ status: response.statusCode ?? null, error: null });
        },
      );
      outgoing.on('timeout', () => outgoing.destroy(new Error('timed out')));
      outgoing.on('error', (error) =>
        resolve({ status: null, error: error.message }),
      );
      outgoing.end(webhook.body);
    });
  }

  /**
   * A socket lookup that resolves every address of the host and fails unless all of them are public.
   * @param resolve Resolver of every address of a host name.
   * @returns The lookup for `https.request`.
   */
  static lookupOf(
    resolve: (
      hostname: string,
      callback: (
        error: NodeJS.ErrnoException | null,
        addresses: readonly LookupAddress[],
      ) => void,
    ) => void,
  ): LookupFunction {
    return (hostname, options, callback) => {
      resolve(hostname, (error, addresses) => {
        if (error !== null) {
          callback(error, '', 0);
          return;
        }
        const first = addresses[0];
        if (
          first === undefined ||
          addresses.some(
            (address) => !EndpointUrlPolicy.isPublicAddress(address.address),
          )
        ) {
          callback(
            Object.assign(new Error(`address not allowed for ${hostname}`), {
              code: 'EADDRNOTALLOWED',
            }),
            '',
            0,
          );
          return;
        }
        if (options.all === true) {
          (
            callback as unknown as (
              error: null,
              addresses: readonly LookupAddress[],
            ) => void
          )(null, addresses);
          return;
        }
        callback(null, first.address, first.family);
      });
    };
  }
}
