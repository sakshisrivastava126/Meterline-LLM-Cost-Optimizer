import { z } from "zod";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import {
  MAX_WORKLOAD_LINES,
  MIN_WORKLOAD_LINES,
  providerSchema,
  qualitySchema,
  taskTypeSchema,
} from "@/engine/schema";
import type { ModelPrice } from "@/engine/types";
import { defaultLine } from "./defaults";
import type { FormLine } from "./formValues";

/**
 * Versioned key: if the saved shape ever changes incompatibly, bump to -v2 so old data is ignored
 * instead of being read into the wrong shape.
 */
export const STORAGE_KEY = "llmco-workload-v1";
export const STORAGE_VERSION = 1;

/**
 * What is saved: the form lines, and the lines last calculated (so results can be recalculated
 * after a reload). Never the report itself, nor errors or UI state.
 */
export type PersistedForm = { lines: FormLine[]; lastCalculated: FormLine[] | null };

/** The subset of the Web Storage API we use; tests pass a fake. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const formLineSchema = z.object({
  id: z.string().min(1),
  provider: providerSchema,
  modelId: z.string().min(1),
  taskType: taskTypeSchema,
  quality: qualitySchema,
  requestsPerMonth: z.string(),
  avgInputTokens: z.string(),
  avgOutputTokens: z.string(),
  repeatedPrefixPct: z.string(),
  deferrablePct: z.string(),
});

const storedSchema = z.object({
  state: z.object({
    lines: z.array(formLineSchema).min(MIN_WORKLOAD_LINES).max(MAX_WORKLOAD_LINES),
    // Optional: data saved before results were restorable has no such field.
    lastCalculated: z
      .array(formLineSchema)
      .min(MIN_WORKLOAD_LINES)
      .max(MAX_WORKLOAD_LINES)
      .nullable()
      .optional(),
  }),
  version: z.number().optional(),
});

/** localStorage in the browser; undefined on the server. */
export const browserStorage = (): KeyValueStorage | undefined =>
  typeof window === "undefined" ? undefined : window.localStorage;

/**
 * A zustand PersistStorage that never throws. Storage can be missing (server), blocked (privacy
 * settings make even reading `localStorage` throw), full (setItem throws), or hold corrupt or
 * outdated JSON. In every case reading returns null, so the store keeps its defaults, and writing
 * is skipped, so the form keeps working in memory.
 *
 * Saved lines whose model is no longer in the catalog keep their numbers but get the default model,
 * so a pricing update can't leave the select pointing at a model that doesn't exist.
 */
export function safeStorage(
  getStorage: () => KeyValueStorage | undefined,
  catalog: readonly ModelPrice[],
): PersistStorage<PersistedForm> {
  return {
    getItem(name): StorageValue<PersistedForm> | null {
      try {
        const raw = getStorage()?.getItem(name);
        if (raw == null) return null;
        const parsed = storedSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) return null;
        const fallback = defaultLine();
        const lines = parsed.data.state.lines.map((line) =>
          catalog.some((m) => m.id === line.modelId && m.provider === line.provider)
            ? line
            : { ...line, provider: fallback.provider, modelId: fallback.modelId },
        );
        // lastCalculated isn't repaired: if it no longer validates, results simply aren't restored.
        return {
          state: { lines, lastCalculated: parsed.data.state.lastCalculated ?? null },
          version: parsed.data.version,
        };
      } catch {
        return null;
      }
    },
    setItem(name, value) {
      try {
        getStorage()?.setItem(name, JSON.stringify(value));
      } catch {
        // Blocked or full: keep going without saving.
      }
    },
    removeItem(name) {
      try {
        getStorage()?.removeItem(name);
      } catch {
        // Blocked: nothing to remove.
      }
    },
  };
}
