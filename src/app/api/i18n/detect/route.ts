import { NextRequest, NextResponse } from "next/server";
import {
  detectLocaleFromHeaders,
  detectSensitiveContent,
  LOCALE_META,
  type Locale,
  type SensitiveContentFlag,
} from "@/lib/i18n";

// --- POST /api/i18n/detect ---
export async function POST(req: NextRequest) {
  try {
    const headers = req.headers;
    const body = await req.json().catch(() => ({}));
    const text: string | undefined =
      typeof body.text === "string" ? body.text : undefined;

    const locale: Locale = detectLocaleFromHeaders(headers);
    const meta = LOCALE_META[locale];

    let sensitiveFlags: SensitiveContentFlag[] = [];
    if (text) {
      sensitiveFlags = detectSensitiveContent(text, locale);
    }

    return NextResponse.json({
      locale,
      meta,
      sensitiveFlags,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
