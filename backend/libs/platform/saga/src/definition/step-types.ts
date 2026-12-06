import type { CallDefinition } from '@contracts/platform';
import type { z } from 'zod';

/** Input that a step builds for a call: what the client accepts. */
export type StepInputOf<D extends CallDefinition> = z.input<D['input']>;

/** Output that a step receives from a call: the already parsed output. */
export type StepOutputOf<D extends CallDefinition> = z.output<D['output']>;
