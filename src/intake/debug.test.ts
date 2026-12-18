import { describe, expect, it } from "vitest";
import { describeError, redact } from "./debug";

describe("dev error descriptions", () => {
  it("redacts the configured key and anything shaped like a Google API key", () => {
    const other = `AIza${"x".repeat(35)}`;
    expect(redact(`key=my-secret-value and ${other}`, ["my-secret-value"])).toBe(
      "key=[redacted] and [redacted]",
    );
  });

  it("keeps the HTTP status of SDK errors and drops stack traces", () => {
    const error = Object.assign(new Error("Invalid argument:\n  schema too complex"), {
      status: 400,
    });
    expect(describeError(error, [])).toBe("status 400: Invalid argument: schema too complex");
  });

  it("describes other errors by name and caps very long messages", () => {
    expect(describeError(new TypeError("fetch failed"), [])).toBe("TypeError: fetch failed");
    expect(describeError(new Error("x".repeat(2000)), []).length).toBeLessThanOrEqual(601);
    expect(describeError("boom", [])).toBe("non-Error thrown: boom");
  });
});
