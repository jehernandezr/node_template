import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  SendEmailRpc,
  TemplateParameter,
  type SendEmailInput,
} from '@contracts/notifications';
import { InternalApiRoute } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import type { TestServer } from '@platform/service/test-utils';

/** Fake notifications for agreements: it accepts every email and keeps it, as the person's inbox would. */
export class NotificationsStub implements TestServer {
  /** The emails sent, in order. */
  readonly emails: SendEmailInput[] = [];
  private readonly server: Server = createServer((request, response) => {
    this.answer(request, response).catch((error: unknown) => {
      if (!response.headersSent) {
        response.writeHead(500);
      }
      response.end(String(error));
    });
  });

  /** Listens on a free local port. */
  async start(): Promise<void> {
    await new Promise<void>((resolve) =>
      this.server.listen(0, '127.0.0.1', resolve),
    );
  }

  /** Stops listening. */
  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  /**
   * The base URL agreements calls notifications at.
   * @returns The URL of the stub.
   */
  baseUrl(): string {
    const { port } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * The code an email carried.
   * @param messageId Id of the email, which is the id of the code.
   * @returns The code.
   */
  codeOf(messageId: string): string {
    const code = this.emails
      .find((email) => email.messageId === messageId)
      ?.parameters.find((p) => p.name === TemplateParameter.Code)?.value;
    if (code === undefined) {
      throw new Error(`no email ${messageId} carried a code`);
    }
    return code;
  }

  private async answer(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      chunks.push(chunk as Buffer);
    }
    if (
      !(request.url ?? '').endsWith(InternalApiRoute.pathOf(SendEmailRpc.id))
    ) {
      response.writeHead(404).end();
      return;
    }
    const { input } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      input: SendEmailInput;
    };
    this.emails.push(input);
    response.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        outcome: RpcOutcome.success({ messageId: input.messageId }),
      }),
    );
  }
}
