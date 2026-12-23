import { FixedClock } from '@platform/kernel/test-utils';
import {
  InMemoryFileExchange,
  runFileExchangeContract,
} from './utils/index.ts';

runFileExchangeContract(
  'InMemoryFileExchange',
  () => new InMemoryFileExchange(new FixedClock()),
);
