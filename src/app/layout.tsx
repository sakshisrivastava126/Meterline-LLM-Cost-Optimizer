import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteUrl } from "@/server/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const description =
  "Estimate your LLM API spend across 16 models from 6 providers and see which changes cut it.";

export const metadata: Metadata = {
  // Absolute base for og:image / twitter:image URLs (SITE_URL in production).
  metadataBase: new URL(siteUrl()),
  title: "LLM Cost Optimizer",
  description,
  // The default share image comes from app/opengraph-image.tsx and app/twitter-image.tsx.
  openGraph: {
    type: "website",
    siteName: "LLM Cost Optimizer",
    title: "LLM Cost Optimizer",
    description,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "LLM Cost Optimizer", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
