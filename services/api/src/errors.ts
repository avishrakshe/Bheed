import type { ZodError } from 'zod';

/** An error with an HTTP status and a stable machine-readable code for the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (code: string, message: string, details?: unknown): HttpError =>
  new HttpError(400, code, message, details);

export const notFound = (message: string): HttpError => new HttpError(404, 'not_found', message);

export function fromZod(error: ZodError): HttpError {
  return badRequest(
    'invalid_input',
    'Some fields are missing or invalid.',
    error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
  );
}
