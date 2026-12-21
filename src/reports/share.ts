/**
 * Plain share links (no SDKs, no tracking scripts).
 *
 * X: https://x.com/intent/tweet with `text` and `url`, as documented at
 * https://docs.x.com/x-for-websites/post-button/overview (checked 2026-12-19).
 *
 * No LinkedIn link: LinkedIn's official docs only document its JavaScript Share plugin, and the
 * plain share-offsite URL wasn't verified before submission, so it was left out.
 */
export function shareLinks(url: string, text: string): { x: string } {
  const x = new URL("https://x.com/intent/tweet");
  x.searchParams.set("text", text);
  x.searchParams.set("url", url);
  return { x: x.toString() };
}
