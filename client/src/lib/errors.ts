import { ApiError } from "./api";

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/** Turns the API's VALIDATION_ERROR details into a field -> message map. */
export function fieldErrorsFrom(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.code !== "VALIDATION_ERROR") return {};

  const details = error.details as
    | { fieldErrors?: Record<string, string[] | undefined> }
    | undefined;
  const fieldErrors = details?.fieldErrors;
  if (!fieldErrors) return {};

  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (messages && messages.length > 0) {
      result[field] = messages[0] ?? "Check this field";
    }
  }
  return result;
}
