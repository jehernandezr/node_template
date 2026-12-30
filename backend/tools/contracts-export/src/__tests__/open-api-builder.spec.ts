import type { JsonObject } from '../json.type.ts';
import { OpenApiBuilder } from '../open-api-builder.ts';

const contract: JsonObject = {
  formatVersion: 2,
  jsonSchemaDialect: 'https://json-schema.org/draft/2020-12/schema',
  service: 'tasks',
  description: 'Tareas.',
  schemas: {
    Task: {
      type: 'object',
      properties: {
        id: { $ref: '../../platform/export/contract.json#/schemas/Id' },
        status: { $ref: '#/schemas/TaskStatus' },
      },
    },
    TaskStatus: { type: 'string', enum: ['open', 'done'] },
  },
  routes: [
    {
      id: 'tasks.task.list',
      method: 'GET',
      path: '/v1/tasks',
      pathParams: [],
      requestLocation: 'query',
      queryParams: [
        { name: 'status', kind: 'string', list: true },
        { name: 'limit', kind: 'number', list: false },
      ],
      request: { $ref: '#/schemas/ListTasksRequest' },
      response: { $ref: '#/schemas/Task' },
      successStatus: 200,
      errors: ['PLATFORM.VALIDATION.INVALID_INPUT'],
      access: { kind: 'authenticated', permissions: ['tasks:read'] },
      description: 'Lists.',
    },
    {
      id: 'tasks.task.delete',
      method: 'DELETE',
      path: '/v1/tasks/{taskId}',
      pathParams: ['taskId'],
      requestLocation: 'body',
      queryParams: [],
      request: { $ref: '#/schemas/DeleteTaskRequest' },
      response: null,
      successStatus: 204,
      errors: ['TASKS.TASK.NOT_FOUND'],
      access: { kind: 'public' },
      description: 'Deletes.',
    },
    {
      id: 'tasks.gateway-event.receive',
      method: 'POST',
      path: '/v1/webhooks/gateway',
      pathParams: [],
      requestLocation: 'body',
      queryParams: [],
      request: null,
      response: null,
      successStatus: 204,
      errors: [],
      access: { kind: 'signed', source: 'gateway' },
      description: 'Receives a gateway event.',
    },
  ],
};

describe('OpenApiBuilder', () => {
  const document = new OpenApiBuilder().build(contract) as {
    openapi: string;
    info: { title: string };
    paths: Record<string, Record<string, Record<string, unknown>>>;
    components: { schemas: Record<string, unknown> };
  };

  it('offers the server-sent events of a route that streams them next to its JSON', () => {
    const streamed = new OpenApiBuilder().build({
      ...contract,
      routes: [
        {
          ...(contract['routes'] as JsonObject[])[0],
          method: 'POST',
          events: { $ref: '#/schemas/TaskStatus' },
        },
      ],
    }) as typeof document;

    expect(streamed.paths['/v1/tasks']?.['post']?.['responses']).toMatchObject({
      '200': {
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/Task' } },
          'text/event-stream': {
            'x-event-schema': { $ref: '#/components/schemas/TaskStatus' },
          },
        },
      },
    });
  });

  it('describes the service as an OpenAPI 3.1 document', () => {
    expect(document.openapi).toBe('3.1.0');
    expect(document.info.title).toBe('tasks');
  });

  it('turns query parameters, permissions and the success response of a route into its call', () => {
    expect(document.paths['/v1/tasks']?.['get']).toMatchObject({
      callId: 'tasks.task.list',
      parameters: [
        {
          name: 'status',
          in: 'query',
          schema: { type: 'array', items: { type: 'string' } },
        },
        { name: 'limit', in: 'query', schema: { type: 'number' } },
      ],
      security: [{ bearerAuth: [] }],
      'x-permissions': ['tasks:read'],
      'x-error-codes': ['PLATFORM.VALIDATION.INVALID_INPUT'],
      responses: {
        '200': {
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Task' },
            },
          },
        },
      },
    });
    expect(document.paths['/v1/tasks']?.['get']).not.toHaveProperty(
      'requestBody',
    );
  });

  it('gives a public route with a body and no response its path parameter, its body and no security', () => {
    const call = document.paths['/v1/tasks/{taskId}']?.['delete'];

    expect(call).toMatchObject({
      parameters: [{ name: 'taskId', in: 'path', required: true }],
      requestBody: {
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/DeleteTaskRequest' },
          },
        },
      },
      responses: { '204': { description: 'No content.' } },
    });
    expect(call).not.toHaveProperty('security');
  });

  it('names the webhook sender of a signed route instead of a bearer security', () => {
    const call = document.paths['/v1/webhooks/gateway']?.['post'];

    expect(call).toMatchObject({ 'x-webhook-source': 'gateway' });
    expect(call).not.toHaveProperty('security');
  });

  it('points the references to its own components and to the OpenAPI of the other contracts', () => {
    expect(document.components.schemas['Task']).toEqual({
      type: 'object',
      properties: {
        id: {
          $ref: '../../platform/export/openapi.json#/components/schemas/Id',
        },
        status: { $ref: '#/components/schemas/TaskStatus' },
      },
    });
  });
});
