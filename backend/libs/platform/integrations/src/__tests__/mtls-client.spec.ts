import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IntegrationErrorCode } from '../errors/integration-error-code.enum.ts';
import { MtlsClient } from '../mtls/mtls-client.ts';
import type { MtlsIdentity } from '../mtls/mtls-identity.ts';

/** A throwaway certificate authority with a server and a client certificate, made with the `openssl` binary. */
class TestPki {
  readonly directory = mkdtempSync(join(tmpdir(), 'mtls-'));

  constructor() {
    this.authority('ca');
    this.authority('other-ca');
    this.issue('server', 'ca', 'subjectAltName=IP:127.0.0.1');
    this.issue('client', 'ca', 'extendedKeyUsage=clientAuth');
  }

  pem(name: string): string {
    return readFileSync(join(this.directory, name), 'utf8');
  }

  identity(authority = 'ca'): MtlsIdentity {
    return {
      certificate: this.pem('client.crt'),
      privateKey: this.pem('client.key'),
      trustedCa: this.pem(`${authority}.crt`),
    };
  }

  dispose(): void {
    rmSync(this.directory, { recursive: true, force: true });
  }

  private authority(name: string): void {
    this.openssl([
      'req',
      '-x509',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:P-256',
      '-nodes',
      '-keyout',
      `${name}.key`,
      '-out',
      `${name}.crt`,
      '-days',
      '1',
      '-subj',
      `/CN=${name}`,
    ]);
  }

  private issue(name: string, authority: string, extension: string): void {
    writeFileSync(join(this.directory, `${name}.ext`), `${extension}\n`);
    this.openssl([
      'req',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:P-256',
      '-nodes',
      '-keyout',
      `${name}.key`,
      '-out',
      `${name}.csr`,
      '-subj',
      `/CN=${name}`,
    ]);
    this.openssl([
      'x509',
      '-req',
      '-in',
      `${name}.csr`,
      '-CA',
      `${authority}.crt`,
      '-CAkey',
      `${authority}.key`,
      '-CAcreateserial',
      '-out',
      `${name}.crt`,
      '-days',
      '1',
      '-extfile',
      `${name}.ext`,
    ]);
  }

  private openssl(args: readonly string[]): void {
    execFileSync('openssl', args, {
      cwd: this.directory,
      stdio: 'ignore',
    });
  }
}

describe('MtlsClient', () => {
  const pki = new TestPki();
  let server: Server;
  let url: string;
  const seen: (string | undefined)[] = [];

  beforeAll(async () => {
    server = createServer(
      {
        cert: pki.pem('server.crt'),
        key: pki.pem('server.key'),
        ca: pki.pem('ca.crt'),
        requestCert: true,
        rejectUnauthorized: true,
      },
      (request, response) => {
        if (request.url === '/slow') {
          return;
        }
        const peer = (
          request.socket as import('node:tls').TLSSocket
        ).getPeerCertificate();
        seen.push([peer.subject?.CN ?? []].flat().join(','));
        const chunks: Buffer[] = [];
        request.on('data', (chunk: Buffer) => chunks.push(chunk));
        request.on('end', () => {
          response
            .writeHead(202, { 'x-echo': 'yes' })
            .end(Buffer.concat(chunks));
        });
      },
    );
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    url = `https://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    pki.dispose();
  });

  it('presents our certificate and returns the answer of the partner', async () => {
    const client = new MtlsClient(pki.identity(), 5_000);

    const answer = await client.send({
      method: 'POST',
      url: `${url}/transfers`,
      body: new TextEncoder().encode('{"id":"T-1"}'),
    });
    client.close();

    expect(answer.status).toBe(202);
    expect(answer.headers['x-echo']).toBe('yes');
    expect(Buffer.from(answer.body).toString()).toBe('{"id":"T-1"}');
    expect(seen).toEqual(['client']);
  });

  it('refuses a partner whose certificate does not chain to the trusted authority', async () => {
    const client = new MtlsClient(pki.identity('other-ca'), 5_000);

    await expect(client.send({ method: 'GET', url })).rejects.toThrow();
    client.close();
  });

  it('gives up on a partner that does not answer in time', async () => {
    const client = new MtlsClient(pki.identity(), 200);

    await expect(
      client.send({ method: 'GET', url: `${url}/slow` }),
    ).rejects.toMatchObject({ code: IntegrationErrorCode.PartnerTimeout });
    client.close();
  });
});
