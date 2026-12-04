import { Controller, Get, Req } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';
import { InternalHeader } from '@platform/internal-api';

/** Plain controller that answers with the client IP Express resolved for the request and its Lattice identity header. */
@Controller('client-address')
export class ClientAddressController {
  @Get()
  read(
    @Req()
    request: {
      readonly ip?: string;
      readonly headers: IncomingHttpHeaders;
    },
  ): { ip: string | undefined; latticeIdentity?: string | string[] } {
    const latticeIdentity = request.headers[InternalHeader.LatticeIdentity];
    return {
      ip: request.ip,
      ...(latticeIdentity === undefined ? {} : { latticeIdentity }),
    };
  }
}
