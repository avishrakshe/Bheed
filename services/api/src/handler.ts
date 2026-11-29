import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createApp } from './app';
import { awsRuntime } from './runtime';
import { createService } from './service';

const runtime = awsRuntime();
const app = createApp(createService(runtime), runtime.log);

/** API Gateway HTTP API (payload v2) entry point. CORS is handled by the API itself. */
export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const body =
    event.body && event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : (event.body ?? null);
  const response = await app({
    method: event.requestContext.http.method,
    path: event.rawPath,
    query: event.queryStringParameters ?? {},
    body,
    requestId: event.requestContext.requestId,
  });
  return {
    statusCode: response.status,
    headers: response.headers,
    body: JSON.stringify(response.body),
  };
}
