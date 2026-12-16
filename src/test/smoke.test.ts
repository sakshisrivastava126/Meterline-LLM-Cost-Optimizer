import { describe, expect, it } from "vitest";

// Smoke test: proves the Vitest setup runs. Real engine tests live next to the code they cover.
describe("test harness", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
