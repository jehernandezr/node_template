import { FixedClock } from '@platform/kernel/test-utils';

import { ValkeyCommandExecutor } from '../../valkey-command-executor.ts';
import type { ValkeyCommandRunner } from '../../valkey-command-runner.ts';
import { ValkeyErrorTranslator } from '../../valkey-error-translator.ts';
import { ValkeyCircuit } from '../../valkey-circuit.ts';

/** Builds the command executor the adapters receive. */
export class ValkeyExecutors {
  static over(client: ValkeyCommandRunner): ValkeyCommandExecutor {
    return new ValkeyCommandExecutor(
      client,
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new FixedClock()),
    );
  }
}
