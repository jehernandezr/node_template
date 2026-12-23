import { PromptEvalGate, TicketSummaryEvals } from './utils/index.ts';

jest.setTimeout(120_000);

new PromptEvalGate(process.env).describeSuite(new TicketSummaryEvals());
