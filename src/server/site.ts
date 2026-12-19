/**
 * The site's public origin, for share URLs and absolute Open Graph image URLs. Set SITE_URL in
 * production (e.g. https://your-domain); locally it falls back to the dev server's port.
 */
export function siteUrl(env: NodeJS.ProcessEnv = process.env): string {
  return env.SITE_URL?.replace(/\/+$/, "") || "http://localhost:3111";
}
