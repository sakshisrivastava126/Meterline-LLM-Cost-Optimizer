/*
 * Share-card layout for next/og (ImageResponse). It renders with Satori, not a browser: only inline
 * styles, and every element with more than one child needs display: flex. Colours match the site's
 * dark theme (zinc background, one emerald accent). Uses next/og's bundled default font, so
 * rendering needs no network.
 */

export const OG_SIZE = { width: 1200, height: 630 };

const BG = "#09090b";
const TEXT = "#fafafa";
const MUTED = "#a1a1aa";
const ACCENT = "#34d399";

type Props = {
  /** Small line above the headline. */
  eyebrow: string;
  headline: string;
  detail?: string;
  footer: string;
};

export function OgCard({ eyebrow, headline, detail, footer }: Props) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: BG,
        color: TEXT,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", fontSize: 30, color: ACCENT }}>
        LLM Cost Optimizer
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 30, color: MUTED, marginBottom: 20 }}>{eyebrow}</div>
        <div style={{ fontSize: 80, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
          {headline}
        </div>
        {detail && <div style={{ fontSize: 44, color: ACCENT, marginTop: 32 }}>{detail}</div>}
      </div>
      <div
        style={{
          display: "flex",
          borderTop: `2px solid #27272a`,
          paddingTop: 28,
          fontSize: 26,
          color: MUTED,
        }}
      >
        {footer}
      </div>
    </div>
  );
}
