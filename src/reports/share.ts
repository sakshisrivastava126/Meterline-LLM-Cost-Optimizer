/**
 * Plain share links (no SDKs, no tracking scripts).
 *
 * X: https://x.com/intent/tweet with `text` and `url`, as documented at
 * https://docs.x.com/x-for-websites/post-button/overview (checked 2026-12-19).
 *
 * LinkedIn: TODO(verify): LinkedIn's official docs (learn.microsoft.com, Share Plugin page) only
 * document the JavaScript plugin's `data-url`; no official page found for this plain share URL.
 */
export function shareLinks(url: string, text: string): { x: string; linkedin: string } {
  const x = new URL("https://x.com/intent/tweet");
  x.searchParams.set("text", text);
  x.searchParams.set("url", url);
  const linkedin = new URL("https://www.linkedin.com/sharing/share-offsite/");
  linkedin.searchParams.set("url", url);
  return { x: x.toString(), linkedin: linkedin.toString() };
}
