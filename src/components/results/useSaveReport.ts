"use client";

import { useCallback, useState } from "react";
import type { WorkloadLine } from "@/engine/types";
import type { SaveFailureReason, SaveResponse } from "@/reports/handle";

export type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; id: string; url: string }
  | { status: "error"; message: string };

const MESSAGES: Record<SaveFailureReason | "network", string> = {
  rate_limited: "You've saved a lot of reports in the last hour. Please try again later.",
  invalid_input: "These numbers couldn't be saved. Calculate again, then save.",
  disabled:
    "Saving reports isn't available right now. Your numbers are still kept in this browser.",
  store_error: "Something went wrong saving the report. Please try again.",
  network: "Couldn't reach the server. Check your connection and try again.",
};

/**
 * Saves the workload lines (only the lines: the server recomputes the report itself) and returns a
 * public URL. A second call while one is in flight, or after a save, does nothing.
 */
export function useSaveReport(workload: readonly WorkloadLine[]) {
  const [state, setState] = useState<SaveState>({ status: "idle" });

  const save = useCallback(async () => {
    if (state.status === "saving" || state.status === "saved") return;
    setState({ status: "saving" });
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: workload }),
      });
      const data = (await response.json()) as SaveResponse;
      setState(
        data.ok
          ? { status: "saved", id: data.id, url: data.url }
          : { status: "error", message: MESSAGES[data.reason] ?? MESSAGES.store_error },
      );
    } catch {
      setState({ status: "error", message: MESSAGES.network });
    }
  }, [state.status, workload]);

  return { state, save };
}
