import { InMemoryQueueLine } from '../in-memory-queue-line.ts';
import { runQueueLineContract } from './utils/index.ts';

runQueueLineContract('InMemoryQueueLine', () => new InMemoryQueueLine());
