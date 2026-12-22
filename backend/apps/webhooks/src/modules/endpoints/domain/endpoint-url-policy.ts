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

  /**
   * Whether a resolved address is on the public internet, checked before each delivery.
   * @param address IPv4 or IPv6 address, as a resolver returns it.
   * @returns `false` for the ranges `isPublicIpv4` refuses and for IPv6 loopback, unspecified, unique-local,
   * link-local, multicast and documentation addresses; an IPv4-mapped or NAT64 address is judged by its IPv4 part.
   */
  static isPublicAddress(address: string): boolean {
    if (EndpointUrlPolicy.IPV4.test(address)) {
      return EndpointUrlPolicy.isPublicIpv4(address);
    }
    const groups = EndpointUrlPolicy.ipv6Groups(address.toLowerCase());
    if (groups === null) {
      return false;
    }
    const embedded = EndpointUrlPolicy.embeddedIpv4(groups);
    if (embedded !== null) {
      return EndpointUrlPolicy.isPublicIpv4(embedded);
    }
    const [first = 0, second = 0] = groups;
    return !(
      groups.every((group) => group === 0) ||
      (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) ||
      (first & 0xfe00) === 0xfc00 ||
      (first & 0xffc0) === 0xfe80 ||
      (first & 0xff00) === 0xff00 ||
      (first === 0x2001 && second === 0x0db8)
    );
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

  private static ipv6Groups(address: string): number[] | null {
    const [head = '', tail, extra] = address.split('::');
    if (extra !== undefined) {
      return null;
    }
    const parse = (part: string): string[] =>
      part === '' ? [] : part.split(':');
    const left = parse(head);
    const right = tail === undefined ? [] : parse(tail);
    const last = (right.length > 0 ? right : left).at(-1) ?? '';
    const words = (parts: string[]): string[] =>
      parts.flatMap((part) => {
        if (part !== last || !EndpointUrlPolicy.IPV4.test(part)) {
          return [part];
        }
        const value = EndpointUrlPolicy.ipv4Value(part);
        return value === null
          ? ['x']
          : [
              Math.floor(value / 65536).toString(16),
              (value % 65536).toString(16),
            ];
      });
    const leftWords = words(left);
    const rightWords = words(right);
    const missing = 8 - leftWords.length - rightWords.length;
    if ((tail === undefined && missing !== 0) || missing < 0) {
      return null;
    }
    const all = [
      ...leftWords,
      ...Array.from({ length: tail === undefined ? 0 : missing }, () => '0'),
      ...rightWords,
    ];
    if (all.some((word) => !/^[0-9a-f]{1,4}$/.test(word))) {
      return null;
    }
    return all.map((word) => Number.parseInt(word, 16));
  }

  private static embeddedIpv4(groups: readonly number[]): string | null {
    const mapped =
      groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
    const nat64 =
      groups[0] === 0x64 &&
      groups[1] === 0xff9b &&
      groups.slice(2, 6).every((group) => group === 0);
    if (!mapped && !nat64) {
      return null;
    }
    const high = groups[6] ?? 0;
    const low = groups[7] ?? 0;
    return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
  }
}
