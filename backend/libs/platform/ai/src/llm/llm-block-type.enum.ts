/** Kinds of content in a message: text, a call to a tool and the result of one. */
export enum LlmBlockType {
  Text = 'text',
  ToolCall = 'tool_call',
  ToolResult = 'tool_result',
}
