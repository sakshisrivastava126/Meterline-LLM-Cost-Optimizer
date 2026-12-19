import { NextResponse, type NextRequest } from "next/server";
import { isReportId } from "@/reports/id";

/*
 * Report URLs with a malformed id get a real 404 status before rendering. The report page streams
 * (Cache Components), so a notFound() there can only show the 404 UI with a 200 status plus
 * noindex; this catches the obvious junk without a database call. Rewriting to a path no route
 * matches makes Next serve the app's not-found page with status 404.
 */
export function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2];
  if (!isReportId(id)) {
    return NextResponse.rewrite(new URL("/r/not-found/missing", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: "/r/:id" };
