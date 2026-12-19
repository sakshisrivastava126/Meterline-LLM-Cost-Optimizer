import type { Report } from "@/engine/types";
import { ogText } from "@/reports/og";
import { OgCard } from "./card";

export function reportOgCard(report: Report) {
  const text = ogText(report);
  return (
    <OgCard
      eyebrow={
        report.flags.alreadyEfficient
          ? "Saved LLM cost report"
          : "Saved LLM cost report · self-serve changes"
      }
      headline={text.headline}
      detail={text.detail}
      footer="Check your own LLM bill, free"
    />
  );
}
