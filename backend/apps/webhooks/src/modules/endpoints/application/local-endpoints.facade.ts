import { Injectable } from '@nestjs/common';
import { EndpointsFacade } from './endpoints.facade.ts';

/** What other modules of the service may ask of endpoints, answered in the same process. */
@Injectable()
export class LocalEndpointsFacade extends EndpointsFacade {}
