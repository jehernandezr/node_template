import { BearerStreamAuthenticator } from '../auth/bearer-stream-authenticator.ts';
import { runStreamAuthenticatorContract } from './utils/index.ts';

runStreamAuthenticatorContract(
  'BearerStreamAuthenticator',
  (auth) => new BearerStreamAuthenticator(auth.verifier),
  (token) => ({ authorization: `Bearer ${token}` }),
);
