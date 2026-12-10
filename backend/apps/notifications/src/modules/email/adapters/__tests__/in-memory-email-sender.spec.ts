import { InMemoryEmailSender } from '../in-memory-email-sender.ts';

describe('InMemoryEmailSender', () => {
  const email = {
    from: 'no-reply@example.test',
    to: 'bea@example.test',
    subject: 'Invoice issued',
    text: 'Invoice F-0042 was issued.',
    html: '<p>Invoice F-0042 was issued.</p>',
  };

  it('refuses every email while it refuses, as a provider that fails for a while, and keeps none of them', async () => {
    const sender = new InMemoryEmailSender();

    sender.refuse();
    const refused = sender.send(email);

    await expect(refused).rejects.toThrow(InMemoryEmailSender.REFUSAL);
    expect(sender.sent).toEqual([]);
  });

  it('accepts again after it refused and keeps what it accepts', async () => {
    const sender = new InMemoryEmailSender();

    sender.refuse();
    await expect(sender.send(email)).rejects.toThrow();
    sender.accept();

    await expect(sender.send(email)).resolves.toBe('memory-1');
    expect(sender.sent).toEqual([email]);
  });
});
