import { TasksErrorCode } from '@contracts/tasks';
import { LlmBlockType, ScriptedLlmProvider } from '@platform/ai';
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

    const answer = await harness
      .assistant(model)
      .execute(TasksHarness.TENANT, 'What do I have about the meeting?');

    expect(answer).toEqual({
      answer: 'You have to prepare the meeting.',
      taskIds: [meeting.id],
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

  it('only shows the model the tasks of the tenant that asks', async () => {
    const harness = new TasksHarness();
    await harness.aTask('Prepare the meeting');
    const model = new ScriptedLlmProvider([
      ScriptedLlmProvider.toolCall('call-1', 'find_tasks', {}),
      ScriptedLlmProvider.text('You have no tasks.'),
    ]);

    const answer = await harness
      .assistant(model)
      .execute(TasksHarness.OTHER_TENANT, 'What are my tasks?');

    expect(answer.taskIds).toEqual([]);
  });

  it('says the assistant is unavailable when the model does not answer', async () => {
    const harness = new TasksHarness();

    await expect(
      harness
        .assistant(new UnavailableLlmProvider())
        .execute(TasksHarness.TENANT, 'What are my tasks?'),
    ).rejects.toMatchObject({ code: TasksErrorCode.AssistantUnavailable });
  });

  it('says the assistant declined when the model refuses', async () => {
    const harness = new TasksHarness();

    await expect(
      harness
        .assistant(
          new ScriptedLlmProvider([ScriptedLlmProvider.refusal('cyber')]),
        )
        .execute(TasksHarness.TENANT, 'What are my tasks?'),
    ).rejects.toMatchObject({ code: TasksErrorCode.AssistantDeclined });
  });
});
