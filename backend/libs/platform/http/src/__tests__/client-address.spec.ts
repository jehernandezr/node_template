import { ClientAddress } from '../client-address.ts';

const SOCKET = { remoteAddress: '10.0.1.25' };

describe('ClientAddress', () => {
  it('takes the IPv4 address of CloudFront-Viewer-Address without its port', () => {
    expect(
      ClientAddress.of({
        headers: { 'cloudfront-viewer-address': '203.0.113.9:46532' },
        socket: SOCKET,
      }),
    ).toBe('203.0.113.9');
  });

  it('takes the IPv6 address of CloudFront-Viewer-Address without its port', () => {
    expect(
      ClientAddress.of({
        headers: { 'cloudfront-viewer-address': '2001:DB8::7:46532' },
        socket: SOCKET,
      }),
    ).toBe('2001:db8::7');
  });

  it('ignores a spoofed X-Forwarded-For and keeps the socket address', () => {
    expect(
      ClientAddress.of({
        headers: { 'x-forwarded-for': '198.51.100.1' },
        socket: SOCKET,
      }),
    ).toBe(SOCKET.remoteAddress);
  });

  it.each(['203.0.113.9', 'not-an-ip:443', ':443'])(
    'falls back to the socket address when CloudFront-Viewer-Address is %s',
    (value) => {
      expect(
        ClientAddress.of({
          headers: { 'cloudfront-viewer-address': value },
          socket: SOCKET,
        }),
      ).toBe(SOCKET.remoteAddress);
    },
  );

  it('is empty when neither the header nor the socket give an address', () => {
    expect(ClientAddress.of({ headers: {} })).toBe('');
  });
});
