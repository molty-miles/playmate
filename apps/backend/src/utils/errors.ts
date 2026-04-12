/**
 * @fileoverview Shared error-handling utilities
 * @module errors
 */

/** Extracts a human-readable message from any thrown value. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/** Extracts common error properties from any thrown value. */
export function getErrorProperties(error: unknown): {
  message: string;
  code?: string;
  stack?: string;
} {
  if (error instanceof Error) {
    return {
      message: error.message,
      code: "code" in error ? String((error as NodeJS.ErrnoException).code) : undefined,
      stack: error.stack,
    };
  }
  return { message: String(error) };
}
