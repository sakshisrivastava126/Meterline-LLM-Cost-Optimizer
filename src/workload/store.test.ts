import { describe, expect, it } from "vitest";
import { MODELS } from "@/data/pricing";
import { defaultLine } from "./defaults";
import type { FormLine } from "./formValues";
import { STORAGE_KEY, type KeyValueStorage } from "./persistence";
import { createWorkloadStore } from "./store";

/** In-memory stand-in for localStorage. */
function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** A default line without its random id, for comparing shapes. */
const defaultFields: Partial<FormLine> = { ...defaultLine("x") };
delete defaultFields.id;

const saved = (lines: FormLine[]) => JSON.stringify({ state: { lines }, version: 1 });

describe("workload store persistence", () => {
  it("falls back to defaults, without throwing, when the saved JSON is corrupt", () => {
    const storage = memoryStorage({ [STORAGE_KEY]: "{not json" });
    const store = createWorkloadStore(() => storage, MODELS);
    const { lines } = store.getState();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject(defaultFields);
  });

  it("falls back to defaults when storage is blocked or saved data has the wrong shape", () => {
    const blocked = () => {
      throw new Error("SecurityError: localStorage is disabled");
    };
    expect(createWorkloadStore(blocked, MODELS).getState().lines[0]).toMatchObject(defaultFields);

    const wrongShape = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ state: { lines: [] } }) });
    expect(createWorkloadStore(() => wrongShape, MODELS).getState().lines[0]).toMatchObject(
      defaultFields,
    );
  });

  it("restores saved lines, and keeps working when saving fails", () => {
    const line = { ...defaultLine("saved-1"), requestsPerMonth: "42" };
    const storage = memoryStorage({ [STORAGE_KEY]: saved([line]) });
    const store = createWorkloadStore(() => storage, MODELS);
    expect(store.getState().lines).toEqual([line]);

    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(() => store.getState().updateLine("saved-1", { requestsPerMonth: "43" })).not.toThrow();
    expect(store.getState().lines[0]?.requestsPerMonth).toBe("43");
  });

  it("swaps a saved model that's no longer in the catalog for the default model", () => {
    const line = { ...defaultLine("old"), provider: "openai" as const, modelId: "retired-model" };
    const storage = memoryStorage({ [STORAGE_KEY]: saved([line]) });
    const restored = createWorkloadStore(() => storage, MODELS).getState().lines[0];
    expect(restored).toMatchObject({ id: "old", modelId: defaultFields.modelId });
  });

  it("reset() goes back to one default line and empties storage", () => {
    const storage = memoryStorage();
    const store = createWorkloadStore(() => storage, MODELS);
    store.getState().addLine();
    expect(storage.data.has(STORAGE_KEY)).toBe(true);
    store.getState().reset();
    expect(store.getState().lines).toHaveLength(1);
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
  });

  it("keeps between 1 and 10 lines", () => {
    const store = createWorkloadStore(() => memoryStorage(), MODELS);
    const only = store.getState().lines[0]?.id ?? "";
    store.getState().removeLine(only);
    expect(store.getState().lines).toHaveLength(1);
    for (let i = 0; i < 12; i++) store.getState().addLine();
    expect(store.getState().lines).toHaveLength(10);
  });
});
