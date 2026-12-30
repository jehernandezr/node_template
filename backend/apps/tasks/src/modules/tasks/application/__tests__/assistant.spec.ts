import { TasksErrorCode } from '@contracts/tasks';
import {
  LlmBlockType,
  LlmMessages,
  LlmRole,
  ScriptedLlmProvider,
  AiUserBudget,
} from '@platform/ai';
import { InMemoryRateLimiter } from '@platform/rate-limit';
import {
  TasksHarness,
  UnavailableLlmProvider,
} from '../../__tests__/utils/index.ts';

describe('AskAssistantUseCase', () => {
  it('answers from the tasks the model looked up and says which ones', async () => {
    const harness = new TasksHarness();
    const meeting = await harness.aTask('Prepare the meeting');
    await harness.aTask('Pay the rent');
    const model = new ScriptedLlmProvider([
      ScriptedLlmProvider.toolCall('call-1', 'find_tasks', {
        query: 'meeting',
      }),
      ScriptedLlmProvider.text('You have to prepare the meeting.'),
    ]);

    const answer = await harness.assistant(model).execute(TasksHarness.TENANT, {
      question: 'What do I have about the meeting?',
    });

    expect(answer).toEqual({
      answer: 'You have to prepare the meeting.',
      tasks: [{ id: meeting.id, title: 'Prepare the meeting' }],
    });
    const results = model.requests.at(-1)?.messages.at(-1)?.content ?? [];
    expect(results).toEqual([
      expect.objectContaining({
        type: LlmBlockType.ToolResult,
        isError: false,
        content: expect.stringContaining('Prepare the meeting'),
      }),
    ]);
    expect(model.requests[0]?.tools?.map((tool) => tool.name)).toEqual([
      'find_tasks',
    ]);
  });

  it('passes the text on as the model writes it, when asked', async () => {
    const harness = new TasksHarness();
    const texts: string[] = [];

    const answer = await harness
      .assistant(
        new ScriptedLlmProvider([ScriptedLlmProvider.text('No tasks yet.')]),
      )
      .execute(TasksHarness.TENANT, { question: 'Any tasks?' }, (text) =>
        texts.push(text),
      );

    expect(texts).toEqual(['No tasks yet.']);
    expect(answer.answer).toBe('No tasks yet.');
  });

  it('sends the earlier exchanges before the question, oldest first', async () => {
    const harness = new TasksHarness();
    const model = new ScriptedLlmProvider([
      ScriptedLlmProvider.text('Yes, tomorrow.'),
    ]);

    await harness.assistant(model).execute(TasksHarness.TENANT, {
      question: 'Is it due soon?',
      history: [{ question: 'What is my task?', answer: 'The meeting.' }],
    });

    expect(
      model.requests[0]?.messages.map((message) => [
        message.role,
        LlmMessages.textOf(message),
      ]),
    ).toEqual([
      [LlmRole.User, 'What is my task?'],
      [LlmRole.Assistant, 'The meeting.'],
      [LlmRole.User, 'Is it due soon?'],
    ]);
  });

  it('only shows the model the tasks of the tenant that asks', async () => {
    const harness = new TasksHarness();
    await harness.aTask('Prepare the meeting');
    const model = new ScriptedLlmProvider([
      ScriptedLlmProvider.toolCall('call-1', 'find_tasks', {}),
      ScriptedLlmProvider.text('You have no tasks.'),
    ]);

    const answer = await harness
      .assistant(model)
      .execute(TasksHarness.OTHER_TENANT, { question: 'What are my tasks?' });

    expect(answer.tasks).toEqual([]);
  });

  it('says the assistant is unavailable when the model does not answer', async () => {
    const harness = new TasksHarness();

    await expect(
      harness
        .assistant(new UnavailableLlmProvider())
        .execute(TasksHarness.TENANT, { question: 'What are my tasks?' }),
    ).rejects.toMatchObject({ code: TasksErrorCode.AssistantUnavailable });
  });

  it('says the assistant declined when the model refuses', async () => {
    const harness = new TasksHarness();

    await expect(
      harness
        .assistant(
          new ScriptedLlmProvider([ScriptedLlmProvider.refusal('cyber')]),
        )
        .execute(TasksHarness.TENANT, { question: 'What are my tasks?' }),
    ).rejects.toMatchObject({ code: TasksErrorCode.AssistantDeclined });
  });

  it('says the user spent their daily tokens, and when a question fits again', async () => {
    const harness = new TasksHarness();
    const budget = new AiUserBudget(
      new InMemoryRateLimiter({ clock: harness.clock }),
      1,
    );
    const assistant = harness.assistant(
      new ScriptedLlmProvider([ScriptedLlmProvider.text('None.')]),
      budget,
    );
    await assistant.execute(TasksHarness.TENANT, { question: 'Any tasks?' });

    await expect(
      assistant.execute(TasksHarness.TENANT, { question: 'Any tasks?' }),
    ).rejects.toMatchObject({
      code: TasksErrorCode.AssistantUserLimitReached,
      details: { retryAfterSeconds: expect.any(Number) },
    });
  });
});
