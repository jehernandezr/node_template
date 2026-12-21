import { InMemoryFlagRules } from '../in-memory-flag-rules.ts';
import { runFlagRulesContract } from './utils/index.ts';

runFlagRulesContract('InMemoryFlagRules', () => new InMemoryFlagRules());
