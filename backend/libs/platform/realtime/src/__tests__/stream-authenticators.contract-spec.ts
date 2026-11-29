import { BearerStreamAuthenticator } from '../auth/bearer-stream-authenticator.js';
import { runStreamAuthenticatorContract } from './utils/index.js';

runStreamAuthenticatorContract(
  'BearerStreamAuthenticator',
  (auth) => new BearerStreamAuthenticator(auth.verifier),
  (token) => ({ authorization: `Bearer ${token}` }),
);
