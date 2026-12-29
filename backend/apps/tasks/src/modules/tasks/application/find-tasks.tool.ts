import {
  TaskStatus,
  TasksLimits,
  type AssistantTaskRef,
} from '@contracts/tasks';
import { AiTool, type AiCallContext } from '@platform/ai';
import { z } from 'zod';
import type { ListTasksUseCase } from './list-tasks.use-case.ts';

const FindTasksInput = z.object({
  query: z
    .string()
    .min(TasksLimits.searchQueryMin)
    .max(TasksLimits.searchQueryMax)
    .optional()
    .describe(
      'Words to search in the title and description; leave it out to list the newest tasks.',
    ),
  status: z.enum(TaskStatus).optional().describe('Only tasks in this status.'),
});

/**
 * The assistant's read of the tasks: it searches or lists the tenant's tasks with `ListTasksUseCase`, so the request's
 * tenant and permissions apply, and remembers the tasks it showed the model.
 */
export class FindTasksTool extends AiTool<z.infer<typeof FindTasksInput>> {
  static readonly LIMIT = 10;

  readonly name = 'find_tasks';
  readonly description =
    'Searches the tasks of the organization by text, or lists the newest ones, optionally only those in one status. Returns their id, title, status and description.';
  readonly input = FindTasksInput;
  private readonly shown = new Map<string, AssistantTaskRef>();

  constructor(private readonly listTasks: ListTasksUseCase) {
    super();
  }

  /** The tasks the model was shown, in the order it first saw them. */
  get seen(): AssistantTaskRef[] {
    return [...this.shown.values()];
  }

  /**
   * Lists or searches the tasks of the request's tenant and remembers their ids and titles.
   * @param _context Tenant and user of the conversation; the request context already carries them.
   * @param input Search text and status, both optional.
   * @returns The tasks as JSON for the model.
   */
  async run(
    _context: AiCallContext,
    input: z.infer<typeof FindTasksInput>,
  ): Promise<string> {
    const page = await this.listTasks.execute({
      q: input.query,
      status: input.status,
      limit: FindTasksTool.LIMIT,
    });
    for (const task of page.items) {
      if (!this.shown.has(task.id)) {
        this.shown.set(task.id, { id: task.id, title: task.title });
      }
    }
    return JSON.stringify({
      tasks: page.items.map(({ id, title, status, description }) => ({
        id,
        title,
        status,
        description,
      })),
    });
  }
}
