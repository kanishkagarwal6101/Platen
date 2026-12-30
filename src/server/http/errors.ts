export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details: unknown[];
  };
};

export function apiError(
  code: string,
  message: string,
  details: unknown[] = [],
): ApiErrorBody {
  return { error: { code, message, details } };
}

export class IntegrationNotConfiguredError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "IntegrationNotConfiguredError";
    this.code = code;
  }
}
