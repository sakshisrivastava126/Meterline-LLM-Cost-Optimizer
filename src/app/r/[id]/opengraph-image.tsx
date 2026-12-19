import { ImageResponse } from "next/og";
import { OG_SIZE } from "@/og/card";
import { reportOgCard } from "@/og/reportCard";
import { loadReport } from "@/server/reports";

/* Share image for a saved report: the annual self-serve savings, or "already efficient". */

export const alt = "LLM API savings from a saved LLM Cost Optimizer report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stored = await loadReport(id);
  if (!stored) return new Response("Not found", { status: 404 });
  return new ImageResponse(reportOgCard(stored.report), OG_SIZE);
}
