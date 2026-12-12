import { defineRpc } from '@contracts/platform';
import { IdentityErrorCode, IdentityRpc } from '../enums/identifiers.enum.ts';
import {
  ApiKeyPrincipalSchema,
  AuthenticateApiKeyInputSchema,
} from '../schemas/api-key.schema.ts';

/** Validates an API key and returns its principal. It only reads, so it declares no compensation. */
export const AuthenticateApiKeyRpc = defineRpc({
  id: IdentityRpc.AuthenticateApiKey,
  input: AuthenticateApiKeyInputSchema,
  output: ApiKeyPrincipalSchema,
  idempotent: true,
  mutating: false,
  errors: [
    IdentityErrorCode.ApiKeyInvalid,
    IdentityErrorCode.ApiKeyExpired,
    IdentityErrorCode.ApiKeyIpNotAllowed,
    IdentityErrorCode.ServiceAccountDisabled,
    IdentityErrorCode.TenantSuspended,
  ],
  timeoutMs: 3000,
  description: 'Validates an API key and returns its principal.',
});
