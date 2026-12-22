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
import {
  FileStatus,
  StoreDocumentRpc,
  type StoreDocumentInput,
  type StoredFileView,
} from '@contracts/files';
import { InternalApiRoute } from '@platform/internal-api';
import { FixedClock } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import type { TestServer } from '@platform/service/test-utils';

/**
 * Fake notifications and files for agreements: it keeps every email, as the person's inbox would, and every document
 * stored, as files would, giving each the id of the acceptance its name carries.
 */
export class PeersStub implements TestServer {
  /** The emails sent, in order. */
  readonly emails: SendEmailInput[] = [];
  /** The documents stored, by file id. */
  readonly documents = new Map<string, StoreDocumentInput>();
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
    const url = request.url ?? '';
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      input: unknown;
    };
    if (url.endsWith(InternalApiRoute.pathOf(SendEmailRpc.id))) {
      const input = body.input as SendEmailInput;
      this.emails.push(input);
      PeersStub.reply(response, { messageId: input.messageId });
      return;
    }
    if (url.endsWith(InternalApiRoute.pathOf(StoreDocumentRpc.id))) {
      const input = body.input as StoreDocumentInput;
      const fileId = PeersStub.fileIdOf(input.fileName);
      this.documents.set(fileId, input);
      PeersStub.reply(response, PeersStub.viewOf(fileId, input));
      return;
    }
    response.writeHead(404).end();
  }

  private static reply(response: ServerResponse, value: unknown): void {
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ outcome: RpcOutcome.success(value) }));
  }

  private static fileIdOf(fileName: string): string {
    return (
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.exec(
        fileName,
      )?.[0] ?? ''
    );
  }

  private static viewOf(
    fileId: string,
    input: StoreDocumentInput,
  ): StoredFileView {
    const at = new FixedClock().now().toISOString();
    return {
      id: fileId,
      fileName: input.fileName,
      contentType: input.contentType,
      size: Buffer.from(input.contentBase64, 'base64').length,
      status: FileStatus.Ready,
      createdAt: at,
      readyAt: at,
      createdBy: input.createdBy,
    };
  }
}
