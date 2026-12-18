import { persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { MAX_WORKLOAD_LINES } from "@/engine/schema";
import type { ModelPrice } from "@/engine/types";
import { MODELS } from "@/data/pricing";
import { defaultLine } from "./defaults";
import type { FormLine } from "./formValues";
import {
  browserStorage,
  safeStorage,
  STORAGE_KEY,
  STORAGE_VERSION,
  type KeyValueStorage,
  type PersistedForm,
} from "./persistence";

export type WorkloadState = {
  lines: FormLine[];
  /** Appends a default line (no-op at the 10-line limit). */
  addLine: () => void;
  /** Removes a line (no-op if it's the last one: a workload always has at least one line). */
  removeLine: (id: string) => void;
  updateLine: (id: string, patch: Partial<Omit<FormLine, "id">>) => void;
  /** Replaces every line, e.g. with the example workload. */
  setLines: (lines: FormLine[]) => void;
  /** Back to one default line, and the saved copy is deleted. */
  reset: () => void;
};

/**
 * Creates the form store, saved to `getStorage()` under STORAGE_KEY. With synchronous storage
 * (localStorage) zustand restores the saved lines while the store is created, before any render.
 */
export function createWorkloadStore(
  getStorage: () => KeyValueStorage | undefined = browserStorage,
  catalog: readonly ModelPrice[] = MODELS,
) {
  return createStore<WorkloadState>()(
    persist<WorkloadState, [], [], PersistedForm>(
      (set, _get, api) => ({
        lines: [defaultLine()],
        addLine: () =>
          set((s) =>
            s.lines.length >= MAX_WORKLOAD_LINES ? s : { lines: [...s.lines, defaultLine()] },
          ),
        removeLine: (id) =>
          set((s) => (s.lines.length <= 1 ? s : { lines: s.lines.filter((l) => l.id !== id) })),
        updateLine: (id, patch) =>
          set((s) => ({ lines: s.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
        setLines: (lines) => set({ lines }),
        reset: () => {
          set({ lines: [defaultLine()] });
          // set() just saved the defaults; remove them so storage is really empty.
          api.persist.clearStorage();
        },
      }),
      {
        name: STORAGE_KEY,
        version: STORAGE_VERSION,
        storage: safeStorage(getStorage, catalog),
        partialize: (s) => ({ lines: s.lines }),
      },
    ),
  );
}

/** The app's single store. On the server storage is undefined, so it just holds defaults. */
export const workloadStore = createWorkloadStore();
