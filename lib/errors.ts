export type WidgetErrorCode =
  | 'missing-username'
  | 'invalid-username'
  | 'invalid-option'
  | 'user-not-found'
  | 'rate-limited'
  | 'upstream-error'
  | 'internal-error';

export class WidgetError extends Error {
  readonly code: WidgetErrorCode;
  readonly status: number;

  constructor(code: WidgetErrorCode, message: string, status = 400) {
    super(message);
    this.name = 'WidgetError';
    this.code = code;
    this.status = status;
  }
}

export function isWidgetError(error: unknown): error is WidgetError {
  return error instanceof WidgetError;
}

export function toWidgetError(error: unknown): WidgetError {
  if (isWidgetError(error)) return error;
  return new WidgetError(
    'internal-error',
    'The widget could not be generated. Please try again in a moment.',
    500,
  );
}
