/** One earlier question of the conversation and the answer it got. */
export interface AssistantExchange {
  question: string;
  answer: string;
}

/** A question to the tasks assistant about the tasks of the active tenant, after the earlier exchanges it follows. */
export interface AskAssistantRequest {
  question: string;
  history?: AssistantExchange[];
}

/** A task the assistant looked at, named so the client can cite it. */
export interface AssistantTaskRef {
  id: string;
  title: string;
}

/** The assistant's answer and the tasks it looked at to give it. */
export interface AssistantAnswer {
  answer: string;
  tasks: AssistantTaskRef[];
}
