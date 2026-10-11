const EMPTY_ERROR = "PaperOS received an empty error response. Check the operation output for details.";
const UNREADABLE_ERROR = "PaperOS received an unreadable error response.";

export function formatOperationError(cause: unknown): string {
  return errorPayload(cause) ?? EMPTY_ERROR;
}

function errorPayload(cause: unknown): string | null {
  if (cause instanceof Error) {
    const message = cause.message.trim();
    const code = "code" in cause && typeof cause.code === "string" ? cause.code.trim() : "";
    return message ? (code ? `${message} (${code})` : message) : null;
  }
  if (typeof cause === "string") {
    const value = cause.trim();
    if (!value) return null;
    if (value.startsWith("{")) {
      try {
        return errorPayload(JSON.parse(value) as unknown);
      } catch {
        return value;
      }
    }
    return value;
  }
  if (typeof cause === "object" && cause !== null) {
    const message =
      "message" in cause && typeof cause.message === "string" ? cause.message.trim() : "";
    const code = "code" in cause && typeof cause.code === "string" ? cause.code.trim() : "";
    if (message) return code ? `${message} (${code})` : message;
    if ("error" in cause && typeof cause.error === "string") return errorPayload(cause.error);
    try {
      return JSON.stringify(cause) ?? UNREADABLE_ERROR;
    } catch {
      return UNREADABLE_ERROR;
    }
  }
  return cause === null || cause === undefined ? null : String(cause);
}
