import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  FileStatus,
  StoreDocumentRpc,
  type StoreDocumentInput,
  type StoredFileView,
} from '@contracts/files';
import { InternalApiRoute } from '@platform/internal-api';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import type { TestServer } from '@platform/service/test-utils';

/** Fake files for billing: it keeps every document stored, by the file id it gives it. */
export class FilesStub implements TestServer {
  /** The documents stored, by file id. */
  readonly documents = new Map<string, StoreDocumentInput>();
  private readonly ids = new SequentialIdGenerator();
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
   * The base URL billing calls files at.
   * @returns The URL of the stub.
   */
  baseUrl(): string {
    const { port } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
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
      !(request.url ?? '').endsWith(
        InternalApiRoute.pathOf(StoreDocumentRpc.id),
      )
    ) {
      response.writeHead(404).end();
      return;
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      input: StoreDocumentInput;
    };
    const fileId = this.ids.next().toString();
    this.documents.set(fileId, body.input);
    response.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        outcome: RpcOutcome.success(FilesStub.viewOf(fileId, body.input)),
      }),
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
      ...(input.recordClass === undefined
        ? {}
        : { recordClass: input.recordClass }),
    };
  }
}
