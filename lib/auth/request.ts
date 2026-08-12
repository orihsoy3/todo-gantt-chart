import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";

function getCookieValue(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;

  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

/** Returns a 401 response when the session cookie is missing or invalid. */
export async function unauthorizedUnlessAuthed(request: Request): Promise<NextResponse | null> {
  const token = getCookieValue(request, SESSION_COOKIE_NAME);
  if (await verifySessionToken(token)) return null;
  return NextResponse.json(
    { error: "認証が必要です" },
    { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
