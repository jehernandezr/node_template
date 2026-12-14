import { FixedClock } from '@platform/kernel/test-utils';
import { HmacSigner } from '../hmac-signer.ts';
import { runInternalRequestSignerContract } from '../../__tests__/utils/index.ts';

runInternalRequestSignerContract(async () => {
  const clock = new FixedClock();
  return {
    signer: new HmacSigner('contract-secret-of-the-signer', clock),
    clock,
  };
});
