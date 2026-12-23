import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  InMemoryApprovalRequests,
  runApprovalRequestsContract,
} from './utils/index.ts';

runApprovalRequestsContract('InMemoryApprovalRequests', () => {
  const ids = new SequentialIdGenerator();
  return {
    requests: new InMemoryApprovalRequests(),
    nextId: () => ids.next().toString(),
  };
});
