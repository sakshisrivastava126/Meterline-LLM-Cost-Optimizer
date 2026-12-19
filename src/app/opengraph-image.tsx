import { ImageResponse } from "next/og";
import { MODELS } from "@/data/pricing";
import { OG_SIZE, OgCard } from "@/og/card";

/* Default share image for the home page (and any page without its own). Static: built once. */

export const alt = "LLM Cost Optimizer: find out what your LLM API bill should be";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PROVIDERS = new Set(MODELS.map((m) => m.provider)).size;

export default function Image() {
  return new ImageResponse(
    <OgCard
      eyebrow="Free · no login"
      headline="Find out what your LLM API bill should be"
      detail="Cheaper models · routing · caching · batch"
      footer={`${MODELS.length} models from ${PROVIDERS} providers, priced from their official pages`}
    />,
    OG_SIZE,
  );
}
