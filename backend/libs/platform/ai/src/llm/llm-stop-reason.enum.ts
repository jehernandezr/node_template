/** Why the model stopped: it finished, ran out of tokens, wants a tool or declined. */
export enum LlmStopReason {
  EndTurn = 'end_turn',
  MaxTokens = 'max_tokens',
  ToolUse = 'tool_use',
  Refusal = 'refusal',
}
