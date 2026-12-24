import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { WebhooksErrorCode as C } from '../enums/identifiers.enum.ts';

const pub = ErrorSpecs.pub;

/** Catalog of the webhooks codes. */
export const webhooksErrorCatalog = defineErrorCatalog(C, {
  [C.EndpointNotFound]: pub(404, false, 'The endpoint does not exist.'),
  [C.UrlNotAllowed]: pub(
    400,
    false,
    'The address is not an HTTPS address on the public internet.',
  ),
  [C.LimitReached]: pub(
    409,
    false,
    'The tenant already has as many endpoints as allowed.',
  ),
  [C.EndpointDisabled]: pub(
    409,
    false,
    'The endpoint is disabled; enable it first.',
  ),
  [C.DeliveryNotFound]: pub(
    404,
    false,
    'The delivery does not exist in the endpoint.',
  ),
  [C.DeliveryNotFailed]: pub(
    409,
    false,
    'Only a failed delivery can be sent again.',
  ),
});
