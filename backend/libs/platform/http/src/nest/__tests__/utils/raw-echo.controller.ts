import { Controller, Put, Req } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';

/** Controller outside the contract that reads its body as a stream: the app lists its path in `rawBodyPaths`. */
@Controller(RawEchoController.PATH)
export class RawEchoController {
  static readonly PATH = 'raw-echo';

  /**
   * Counts the bytes of the body, whatever its media type.
   * @param request The request, read as a stream.
   * @returns The number of bytes received.
   */
  @Put()
  async echo(@Req() request: IncomingMessage): Promise<{ bytes: number }> {
    let bytes = 0;
    for await (const chunk of request as AsyncIterable<Buffer>) {
      bytes += chunk.length;
    }
    return { bytes };
  }
}
