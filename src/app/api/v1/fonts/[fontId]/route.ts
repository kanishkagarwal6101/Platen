import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { FONT_FILES, isDesignerFontId } from "@/core/fonts/catalogue";
import { apiError } from "@/server/http/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ fontId: string }> },
) {
  const { fontId } = await context.params;
  if (!isDesignerFontId(fontId)) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  const relative = FONT_FILES[fontId];
  if (!relative) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  const absolute = path.join(process.cwd(), "assets", "fonts", relative);
  const bytes = await readFile(absolute);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "font/ttf",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
