import type { ApiGatewayHttpEvent } from '../../lambda/api-gateway-http-event.ts';

/** Builds an API Gateway event with payload format 2.0; each `with*` changes a field. */
export class ApiGatewayEventBuilder {
  private event: {
    version: string;
    rawPath: string;
    rawQueryString: string;
    headers?: Record<string, string | undefined>;
    cookies?: string[];
    requestContext: {
      requestId: string;
      domainName?: string;
      http: { method: string; sourceIp?: string };
    };
    body?: string;
    isBase64Encoded?: boolean;
  };

  private constructor(method: string, rawPath: string) {
    this.event = {
      version: '2.0',
      rawPath,
      rawQueryString: '',
      requestContext: {
        requestId: 'request-1',
        http: { method },
      },
    };
  }

  static aRequest(
    method = 'GET',
    rawPath = '/greeting',
  ): ApiGatewayEventBuilder {
    return new ApiGatewayEventBuilder(method, rawPath);
  }

  /**
   * Starts a request as a Lambda function URL delivers it: payload format 2.0 on the `lambda-url` domain.
   * @param method HTTP method.
   * @param rawPath Request path.
   * @returns The builder.
   */
  static aFunctionUrlRequest(
    method = 'GET',
    rawPath = '/greeting',
  ): ApiGatewayEventBuilder {
    const builder = new ApiGatewayEventBuilder(method, rawPath);
    builder.event.requestContext.domainName =
      'abcdefghijklmnopqrstuvwxyz012345.lambda-url.us-east-1.on.aws';
    return builder;
  }

  withQuery(rawQueryString: string): this {
    this.event.rawQueryString = rawQueryString;
    return this;
  }

  withHeaders(headers: Record<string, string | undefined>): this {
    this.event.headers = headers;
    return this;
  }

  withCookies(cookies: string[]): this {
    this.event.cookies = cookies;
    return this;
  }

  withSourceIp(sourceIp: string): this {
    this.event.requestContext.http.sourceIp = sourceIp;
    return this;
  }

  withBody(body: string, isBase64Encoded = false): this {
    this.event.body = body;
    this.event.isBase64Encoded = isBase64Encoded;
    return this;
  }

  build(): ApiGatewayHttpEvent {
    return { ...this.event };
  }
}
