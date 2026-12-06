import { InternalHeader } from '@platform/internal-api';
import { LatticeEventBuilder } from '../../__tests__/utils/lattice-event.builder.ts';
import { ApiGatewayEventBuilder } from '../../__tests__/utils/api-gateway-event.builder.ts';
import { LatticeEventTranslator } from '../lattice-event-translator.ts';

const CALL = 'identity.access.check.v1';

describe('LatticeEventTranslator', () => {
  const translator = new LatticeEventTranslator();

  it('tells a Lattice event from an API Gateway one', () => {
    expect(
      translator.accepts(LatticeEventBuilder.anInternalCall(CALL).build()),
    ).toBe(true);
    expect(translator.accepts(ApiGatewayEventBuilder.aRequest().build())).toBe(
      false,
    );
  });

  it.each([
    [`/internal/calls/${CALL}`, true],
    ['/v1/tasks', false],
    ['/internal/calls', false],
    ['/internal/callsx/a', false],
    ['/internal/calls/../../v1/tasks', false],
    ['/internal/calls/%2e%2e/%2E%2e/v1/tasks', false],
    ['/internal/calls/./x', true],
  ])('treats %s as an internal call: %s', (path, internal) => {
    expect(
      translator.isInternalCall(
        LatticeEventBuilder.aRequest('POST', path).build(),
      ),
    ).toBe(internal);
  });

  it('forwards the path with its dot segments resolved', () => {
    expect(
      translator.toApiGatewayEvent(
        LatticeEventBuilder.aRequest(
          'POST',
          `/internal/calls/x/%2e%2e/${CALL}`,
        ).build(),
      ).rawPath,
    ).toBe(`/internal/calls/${CALL}`);
  });

  it('keeps the method, path, body and joins repeated header values', () => {
    const event = translator.toApiGatewayEvent(
      LatticeEventBuilder.anInternalCall(CALL)
        .withHeaders({
          'Content-Type': ['application/json'],
          accept: ['a', 'b'],
        })
        .withBody('eyJhIjoxfQ==', true)
        .build(),
    );

    expect(event).toMatchObject({
      rawPath: `/internal/calls/${CALL}`,
      rawQueryString: '',
      requestContext: { http: { method: 'POST' } },
      body: 'eyJhIjoxfQ==',
      isBase64Encoded: true,
      headers: { 'content-type': 'application/json', accept: 'a,b' },
    });
  });

  it('drops the query the path carries and builds it from the query parameters', () => {
    const event = translator.toApiGatewayEvent(
      LatticeEventBuilder.aRequest('POST', '/internal/calls/x?a=1')
        .withQuery({ a: ['1'] })
        .build(),
    );

    expect(event.rawPath).toBe('/internal/calls/x');
    expect(event.rawQueryString).toBe('a=1');
  });

  it('builds the query string from every value of each parameter', () => {
    const event = translator.toApiGatewayEvent(
      LatticeEventBuilder.aRequest('GET', '/internal/calls/x')
        .withQuery({ a: ['1', '2'], b: ['x y'] })
        .build(),
    );

    expect(event.rawQueryString).toBe('a=1&a=2&b=x+y');
  });

  it('passes the authenticated caller as the identity header', () => {
    const event = translator.toApiGatewayEvent(
      LatticeEventBuilder.anInternalCall(CALL)
        .fromRole('nt-dev-tasks-api-task')
        .build(),
    );

    expect(event.headers?.[InternalHeader.LatticeIdentity]).toBe(
      'Principal=arn:aws:iam::123456789012:assumed-role/nt-dev-tasks-api-task/session-1; SessionName=session-1; Type=AWS_IAM',
    );
  });

  it('passes an sts caller principal as it arrived', () => {
    const event = translator.toApiGatewayEvent(
      LatticeEventBuilder.anInternalCall(CALL)
        .fromStsSession('nt-dev-tasks-api-task')
        .build(),
    );

    expect(event.headers?.[InternalHeader.LatticeIdentity]).toBe(
      'Principal=arn:aws:sts::123456789012:assumed-role/nt-dev-tasks-api-task/session-1; SessionName=session-1; Type=AWS_IAM',
    );
  });

  it('drops an identity header the request carried itself', () => {
    const event = translator.toApiGatewayEvent(
      LatticeEventBuilder.anInternalCall(CALL)
        .withHeaders({
          [InternalHeader.LatticeIdentity]: [
            'Principal=arn:aws:sts::123456789012:assumed-role/forged/s',
          ],
        })
        .build(),
    );

    expect(event.headers).not.toHaveProperty(InternalHeader.LatticeIdentity);
  });

  it('answers in the Lattice shape, without cookies', () => {
    expect(
      translator.toLatticeResponse({
        statusCode: 200,
        headers: { 'content-type': 'application/json' },
        cookies: [],
        body: '{}',
        isBase64Encoded: false,
      }),
    ).toEqual({
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: '{}',
      isBase64Encoded: false,
    });
  });
});
