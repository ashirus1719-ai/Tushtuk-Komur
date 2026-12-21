import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { isImageSlot } from "@/lib/images";

// Serves the owner's replacement photo. The version in the path changes with every upload,
// so a matching URL can be cached for good.
export async function GET(_request: Request, { params }: { params: Promise<{ slot: string; version: string }> }) {
  const { slot, version } = await params;
  if (!isImageSlot(slot) || !/^\d{1,16}$/.test(version)) return new NextResponse(null, { status: 404 });

  const rows = await sql`
    SELECT mime, encode(data, 'base64') AS body, (extract(epoch FROM updated_at) * 1000)::bigint::text AS version
    FROM site_images WHERE slot = ${slot}`;
  const row = rows[0];
  if (!row) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  const current = String(row.version) === version;
  return new NextResponse(Buffer.from(String(row.body), "base64"), {
    headers: {
      "Content-Type": String(row.mime),
      "Cache-Control": current ? "public, max-age=31536000, immutable" : "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
