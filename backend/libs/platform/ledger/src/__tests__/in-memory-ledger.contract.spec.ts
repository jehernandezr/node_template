import { InMemoryLedger } from '../in-memory-ledger.ts';
import { runLedgerContract } from './utils/index.ts';

runLedgerContract('InMemoryLedger', () => new InMemoryLedger());
