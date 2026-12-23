/** A question to the tasks assistant about the tasks of the active tenant. */
export interface AskAssistantRequest {
  question: string;
}

/** The assistant's answer and the tasks it looked at to give it. */
export interface AssistantAnswer {
  answer: string;
  taskIds: string[];
}
