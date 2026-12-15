import { z } from 'zod';
import { sigV4ConfigSchema } from '@platform/adapters-aws';
import { envJson, secret } from '@platform/config';
import {
  internalApiAuthConfigSchema,
  internalApiSignerConfigSchema,
} from '@platform/internal-api';

const BaseUrlsSchema = envJson(z.record(z.string().min(1), z.url()));
const FunctionNamesSchema = envJson(
  z.record(z.string().min(1), z.string().min(1)),
);

/**
 * Variables of the internal API HTTP transport. `INTERNAL_API_BASE_URLS` is a JSON map from service to base
 * URL, for example `{"identity":"https://identity.lattice.example"}`; a service that does not call others leaves it
 * empty. `INTERNAL_API_FUNCTIONS` maps each callee that runs on Lambda to the name of its function, for example
 * `{"tasks":"acme-dev-tasks-api"}`: those are invoked directly and have no base URL. `INTERNAL_API_AUTH` chooses how incoming calls are authenticated and `INTERNAL_API_SIGNER` how outgoing ones
 * are signed. `INTERNAL_API_SHARED_SECRET` is needed while either of them is `hmac`, and
 * `INTERNAL_API_SHARED_SECRET_PREVIOUS` holds the outgoing secret while a rotation reaches every service: incoming
 * calls signed with it are still accepted.
 */
export const internalHttpConfigSchema = z.object({
  INTERNAL_API_SHARED_SECRET: secret({ minLength: 32 }).optional(),
  INTERNAL_API_SHARED_SECRET_PREVIOUS: secret({ minLength: 32 }).optional(),
  INTERNAL_API_BASE_URLS: BaseUrlsSchema.default({}),
  INTERNAL_API_FUNCTIONS: FunctionNamesSchema.default({}),
  ...internalApiAuthConfigSchema.shape,
  ...internalApiSignerConfigSchema.shape,
  ...sigV4ConfigSchema.shape,
});

export type InternalHttpConfig = z.output<typeof internalHttpConfigSchema>;
