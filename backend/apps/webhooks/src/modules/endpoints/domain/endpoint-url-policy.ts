import { WebhooksLimits } from '@contracts/webhooks';
import { WebhooksError } from './webhooks.error.ts';

/**
 * Which addresses an endpoint may have: HTTPS, without credentials, on a public host name or a public IPv4 address.
 * Local names and private, loopback, link-local and reserved IPv4 ranges are refused, as are IPv6 literals. The name
 * is checked again against the resolved addresses before each delivery, since a public name can point inside.
 */
export class EndpointUrlPolicy {
  private static readonly LOCAL_SUFFIXES = [
    'localhost',
    '.localhost',
    '.local',
    '.internal',
    '.home.arpa',
  ];
  private static readonly IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
  private static readonly PRIVATE_IPV4: readonly (readonly [string, number])[] =
    [
      ['0.0.0.0', 8],
      ['10.0.0.0', 8],
      ['100.64.0.0', 10],
      ['127.0.0.0', 8],
      ['169.254.0.0', 16],
      ['172.16.0.0', 12],
      ['192.0.0.0', 24],
      ['192.0.2.0', 24],
      ['192.168.0.0', 16],
      ['198.18.0.0', 15],
      ['198.51.100.0', 24],
      ['203.0.113.0', 24],
      ['224.0.0.0', 3],
    ];

  /**
   * Checks an address and returns it normalized, without its fragment.
   * @param raw Address the tenant entered.
   * @returns The normalized address.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED` when it breaks a rule.
   */
  static normalize(raw: string): string {
    const url = EndpointUrlPolicy.parse(raw);
    if (url.protocol !== 'https:') {
      throw WebhooksError.urlNotAllowed('https is required');
    }
    if (url.username !== '' || url.password !== '') {
      throw WebhooksError.urlNotAllowed('credentials are not allowed');
    }
    EndpointUrlPolicy.assertPublicHost(url.hostname);
    url.hash = '';
    const normalized = url.toString();
    if (normalized.length > WebhooksLimits.urlMax) {
      throw WebhooksError.urlNotAllowed('the address is too long');
    }
    return normalized;
  }

  /**
   * Whether an IPv4 address is on the public internet.
   * @param address Dotted IPv4 address.
   * @returns `false` for private, loopback, link-local, documentation, multicast and reserved ranges.
   */
  static isPublicIpv4(address: string): boolean {
    const value = EndpointUrlPolicy.ipv4Value(address);
    if (value === null) {
      return false;
    }
    return !EndpointUrlPolicy.PRIVATE_IPV4.some(([base, bits]) => {
      const start = EndpointUrlPolicy.ipv4Value(base) ?? 0;
      const size = 2 ** (32 - bits);
      return value >= start && value < start + size;
    });
  }

  private static parse(raw: string): URL {
    try {
      return new URL(raw.trim());
    } catch {
      throw WebhooksError.urlNotAllowed('the address is not a URL');
    }
  }

  private static assertPublicHost(hostname: string): void {
    const host = hostname.toLowerCase().replace(/\.$/, '');
    if (host.startsWith('[')) {
      throw WebhooksError.urlNotAllowed('IPv6 literals are not allowed');
    }
    if (EndpointUrlPolicy.IPV4.test(host)) {
      if (!EndpointUrlPolicy.isPublicIpv4(host)) {
        throw WebhooksError.urlNotAllowed('the address is not public');
      }
      return;
    }
    if (
      !host.includes('.') ||
      EndpointUrlPolicy.LOCAL_SUFFIXES.some(
        (suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix),
      )
    ) {
      throw WebhooksError.urlNotAllowed('the host is not public');
    }
  }

  private static ipv4Value(address: string): number | null {
    const parts = address.split('.').map(Number);
    if (
      parts.length !== 4 ||
      parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
    ) {
      return null;
    }
    return parts.reduce((value, part) => value * 256 + part, 0);
  }
}
