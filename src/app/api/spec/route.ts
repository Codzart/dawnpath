import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// GET /api/spec — downloads the DAWNPATH specification markdown file
// with a Content-Disposition: attachment header so the browser downloads
// it rather than trying to render it inline (which the preview proxy
// intercepts as an error).
export async function GET(_req: NextRequest) {
  try {
    const filePath = join(process.cwd(), "docs", "DAWNPATH_SPEC_v1.1.md");
    const fileBuffer = readFileSync(filePath);

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="DAWNPATH_SPEC_v1.1.md"',
        "Content-Length": fileBuffer.byteLength.toString(),
        "Cache-Control": "no-cache",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
