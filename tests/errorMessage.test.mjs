import assert from "node:assert/strict";
import test from "node:test";
import { formatOperationError } from "../src/errorMessage.ts";

test("formats serialized native AppError objects with their actionable message and code", () => {
  assert.equal(
    formatOperationError({ code: "PROJECT_RESTRICTED", message: "Trust this project first." }),
    "Trust this project first. (PROJECT_RESTRICTED)",
  );
});

test("formats native errors serialized as JSON strings", () => {
  assert.equal(
    formatOperationError('{"code":"PROJECT_NOT_FOUND","message":"Folder no longer exists."}'),
    "Folder no longer exists. (PROJECT_NOT_FOUND)",
  );
});

test("preserves ordinary strings and Error messages", () => {
  assert.equal(formatOperationError("Compilation failed."), "Compilation failed.");
  assert.equal(formatOperationError(new Error("Permission denied.")), "Permission denied.");
});

test("handles nested errors, empty responses, and circular values without hiding details", () => {
  assert.equal(formatOperationError({ error: "Nested failure." }), "Nested failure.");
  assert.equal(
    formatOperationError(null),
    "PaperOS received an empty error response. Check the operation output for details.",
  );

  const circular = {};
  circular.self = circular;
  assert.equal(
    formatOperationError(circular),
    "PaperOS received an unreadable error response.",
  );
});
