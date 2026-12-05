import { MimePlainText } from '../mime-plain-text.js';

const crlf = (lines: readonly string[]): string => lines.join('\r\n');

describe('MimePlainText', () => {
  it('reads a single 7bit text body', () => {
    const raw = crlf([
      'Subject: Hello',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      'Your one-time code is 123456.',
      'Bye.',
    ]);

    expect(MimePlainText.read(raw)).toBe('Your one-time code is 123456.\nBye.');
  });

  it('treats a message without a content type as plain text', () => {
    expect(MimePlainText.read('Subject: Hi\n\nJust text')).toBe('Just text');
  });

  it('decodes a base64 text body', () => {
    const text = 'Tu código es 654321.';
    const raw = crlf([
      'Content-Type: text/plain; charset="utf-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(text).toString('base64'),
    ]);

    expect(MimePlainText.read(raw)).toBe(text);
  });

  it('picks the text part of a multipart/alternative and decodes quoted-printable', () => {
    const raw = crlf([
      'From: no-reply@example.com',
      'Content-Type: multipart/alternative;',
      ' boundary="----=_Part_1"',
      '',
      '------=_Part_1',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      'Hi Smoke,',
      '',
      'Your code to confirm your email is aB3_x-Yz09=3D=3D. A long line that wraps=',
      ' here. C=C3=B3digo',
      '------=_Part_1',
      'Content-Type: text/html; charset=UTF-8',
      '',
      '<p>Hi</p>',
      '------=_Part_1--',
      '',
    ]);

    expect(MimePlainText.read(raw)).toBe(
      'Hi Smoke,\n\nYour code to confirm your email is aB3_x-Yz09==. A long line that wraps here. Código',
    );
  });

  it('finds the text part inside a nested multipart', () => {
    const raw = crlf([
      'Content-Type: multipart/mixed; boundary=outer',
      '',
      '--outer',
      'Content-Type: multipart/alternative; boundary=inner',
      '',
      '--inner',
      'Content-Type: text/plain',
      'Content-Transfer-Encoding: 7bit',
      '',
      'Nested text',
      '--inner--',
      '--outer',
      'Content-Type: application/pdf',
      '',
      'binary',
      '--outer--',
    ]);

    expect(MimePlainText.read(raw)).toBe('Nested text');
  });

  it('decodes a latin-1 quoted-printable body', () => {
    const raw = crlf([
      'Content-Type: text/plain; charset=ISO-8859-1',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      'C=F3digo',
    ]);

    expect(MimePlainText.read(raw)).toBe('Código');
  });

  it('answers undefined when there is no text part', () => {
    const raw = crlf([
      'Content-Type: multipart/alternative; boundary=b',
      '',
      '--b',
      'Content-Type: text/html',
      '',
      '<p>Only HTML</p>',
      '--b--',
    ]);

    expect(MimePlainText.read(raw)).toBeUndefined();
    expect(
      MimePlainText.read('Content-Type: multipart/mixed\n\nno boundary'),
    ).toBeUndefined();
  });
});
