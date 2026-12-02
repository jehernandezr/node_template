#!/usr/bin/env node
/**
 * Runs the tool tests `GuardList.TOOL_TESTS` declares, as the `tooling-test` target and the gate do.
 * Usage: node .claude/guards/run-tool-tests.mjs
 */
import { GuardList } from './guard-list.mjs';
import { NodeTestRun } from './node-test-run.mjs';

process.exitCode = new NodeTestRun(GuardList.TOOL_TESTS).run();
