import { Controller, Get, Req } from '@nestjs/common';

/** Plain controller that answers with the client IP Express resolved for the request. */
@Controller('client-address')
export class ClientAddressController {
  @Get()
  read(@Req() request: { readonly ip?: string }): { ip: string | undefined } {
    return { ip: request.ip };
  }
}
