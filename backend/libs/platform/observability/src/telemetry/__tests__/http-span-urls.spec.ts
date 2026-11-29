import { HttpSpanUrls } from '../http-span-urls.js';

describe('HttpSpanUrls', () => {
  const urls = new HttpSpanUrls();

  it('cuts a URL at its query string or fragment', () => {
    expect(urls.withoutQuery('https://api.test/v1/tasks?token=t#top')).toBe(
      'https://api.test/v1/tasks',
    );
    expect(urls.withoutQuery('/v1/tasks#top')).toBe('/v1/tasks');
    expect(urls.withoutQuery('/v1/tasks')).toBe('/v1/tasks');
  });

  it('drops url.query from a server span', () => {
    expect(urls.incoming()).toEqual({ 'url.query': undefined });
  });

  it('rebuilds url.full of a node:http request without the query, credentials or a default port', () => {
    expect(
      urls.outgoing({
        protocol: 'https:',
        hostname: 'api.test',
        port: 443,
        path: '/v1/tasks?token=t',
        auth: 'user:password',
      }),
    ).toEqual({
      'url.full': 'https://api.test/v1/tasks',
      'url.query': undefined,
    });
  });

  it('keeps a port that is not the default and falls back to http, localhost and the root path', () => {
    expect(urls.outgoing({ port: 8080 })).toEqual({
      'url.full': 'http://localhost:8080/',
      'url.query': undefined,
    });
    expect(urls.outgoing({ host: 'internal:9000', port: 9000 })).toEqual({
      'url.full': 'http://internal:9000/',
      'url.query': undefined,
    });
  });

  it('rebuilds url.full of a fetch request without the query', () => {
    expect(
      urls.fetch({ origin: 'https://api.test', path: '/v1/tasks?token=t' }),
    ).toEqual({
      'url.full': 'https://api.test/v1/tasks',
      'url.query': undefined,
    });
  });
});
