import { ConfigFlagStore } from '../config-flag-store.ts';
import { runFlagStoreContract } from './utils/index.ts';

runFlagStoreContract('ConfigFlagStore', (rules) => new ConfigFlagStore(rules));
