import { NextResponse } from "next/server";
import { isRateLimited } from "@/lib/auth/rate-limit";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/auth/session";

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

function timingSafeEqualString(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const len = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length === bBytes.length ? 0 : 1;
  for (let i = 0; i < len; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export async function POST(request: Request) {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode || !process.env.SESSION_SECRET) {
    return errorResponse("サーバーの認証設定が未完了です", 500);
  }

  if (isRateLimited(clientKey(request))) {
    return errorResponse("試行回数が多すぎます。しばらくしてから再度お試しください", 429);
  }

  const body: unknown = await request.json().catch(() => null);
  const input =
    typeof body === "object" &&
    body !== null &&
    "passcode" in body &&
    typeof (body as { passcode: unknown }).passcode === "string"
      ? (body as { passcode: string }).passcode
      : "";

  if (!timingSafeEqualString(input, passcode)) {
    return errorResponse("パスコードが正しくありません", 401);
  }

  const token = await createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
  return response;
}
