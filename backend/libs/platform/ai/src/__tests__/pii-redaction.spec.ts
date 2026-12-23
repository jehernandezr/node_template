import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmBlockType } from '../llm/llm-block-type.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { PiiRedactor } from '../redaction/pii-redactor.ts';
import { RedactingLlmProvider } from '../redaction/redacting-llm-provider.ts';
import { RedactionSession } from '../redaction/redaction-session.ts';

describe('PiiRedactor', () => {
  const redact = (text: string) =>
    new PiiRedactor().redact(text, new RedactionSession());

  it('replaces emails, phones, valid card numbers and labelled identity numbers', () => {
    expect(
      redact(
        'Soy Ana, CC 1.020.304.050, correo ana.m@correo.com.co, cel +57 300 123 4567 y tarjeta 4111 1111 1111 1111.',
      ),
    ).toBe(
      'Soy Ana, CC [ID_1], correo [EMAIL_1], cel [PHONE_1] y tarjeta [CARD_1].',
    );
    expect(
      redact('NIT: 900555111-3 and passport #AB? no; call (300) 765-4321'),
    ).toBe('NIT: [ID_1] and passport #AB? no; call [PHONE_1]');
  });

  it('leaves amounts, codes and numbers that fail the card check', () => {
    const text =
      'The invoice 2025-0042 is for 1.250.000 COP, order 4111111111111112, ticket 12345678.';

    expect(redact(text)).toBe(text);
  });

  it('gives the same value the same placeholder and restores it', () => {
    const session = new RedactionSession();
    const redactor = new PiiRedactor();

    const first = redactor.redact('ana@x.co and bo@y.co', session);
    const again = redactor.redact('write to ana@x.co', session);

    expect(first).toBe('[EMAIL_1] and [EMAIL_2]');
    expect(again).toBe('write to [EMAIL_1]');
    expect(session.restore('Sent to [EMAIL_2], not [EMAIL_9].')).toBe(
      'Sent to bo@y.co, not [EMAIL_9].',
    );
    expect(session.size).toBe(2);
  });
});

describe('RedactingLlmProvider', () => {
  it('sends placeholders to the model and gives the real values back', async () => {
    const inner = new ScriptedLlmProvider([
      {
        content: [
          { type: LlmBlockType.Text, text: 'I will email [EMAIL_1].' },
          {
            type: LlmBlockType.ToolCall,
            id: 'call-1',
            name: 'send_email',
            input: { to: ['[EMAIL_1]'], phone: '[PHONE_1]' },
          },
        ],
        stopReason: LlmStopReason.ToolUse,
      },
    ]);
    const provider = new RedactingLlmProvider(inner);

    const reply = await provider.complete({
      model: AiModel.Fast,
      system: 'Support agent for ana@x.co',
      messages: [
        LlmMessages.user('Email ana@x.co, my number is 3001234567'),
        LlmMessages.toolResults([
          {
            type: LlmBlockType.ToolResult,
            callId: 'call-0',
            content: '{"owner":"ana@x.co"}',
            isError: false,
          },
        ]),
      ],
      maxTokens: 100,
    });

    const sent = inner.requests[0];
    expect(sent?.system).toBe('Support agent for ana@x.co');
    expect(sent?.messages.map((message) => message.content)).toEqual([
      [
        {
          type: LlmBlockType.Text,
          text: 'Email [EMAIL_1], my number is [PHONE_1]',
        },
      ],
      [
        {
          type: LlmBlockType.ToolResult,
          callId: 'call-0',
          content: '{"owner":"[EMAIL_1]"}',
          isError: false,
        },
      ],
    ]);
    expect(reply.message.content).toEqual([
      { type: LlmBlockType.Text, text: 'I will email ana@x.co.' },
      {
        type: LlmBlockType.ToolCall,
        id: 'call-1',
        name: 'send_email',
        input: { to: ['ana@x.co'], phone: '3001234567' },
      },
    ]);
  });

  it('streams restored text and never cuts a placeholder in half', async () => {
    const chunks = ['Writing to [EM', 'AIL_1] now', ', and [not a tag'];
    class ChunkedProvider extends ScriptedLlmProvider {
      override async stream(
        request: Parameters<ScriptedLlmProvider['stream']>[0],
        onText: (delta: string) => void,
      ) {
        const reply = await this.complete(request);
        chunks.forEach((chunk) => onText(chunk));
        return reply;
      }
    }
    const provider = new RedactingLlmProvider(
      new ChunkedProvider([ScriptedLlmProvider.text(chunks.join(''))]),
    );
    const deltas: string[] = [];

    const reply = await provider.stream(
      {
        model: AiModel.Fast,
        system: 'Support agent',
        messages: [LlmMessages.user('My email is ana@x.co')],
        maxTokens: 100,
      },
      (delta) => deltas.push(delta),
    );

    expect(deltas).toEqual([
      'Writing to ',
      'ana@x.co now',
      ', and ',
      '[not a tag',
    ]);
    expect(LlmMessages.textOf(reply.message)).toBe(
      'Writing to ana@x.co now, and [not a tag',
    );
  });
});
