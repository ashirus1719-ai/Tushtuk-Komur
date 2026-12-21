import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { adminFromRequest, audit } from "@/lib/admin/auth";
import { SITE_TAG } from "@/lib/catalog-store";
import { sql } from "@/lib/db";
import { MAX_IMAGE_BYTES, isImageSlot, sniffImage } from "@/lib/images";

// Owner-only photo replacement. Route handlers are not covered by a layout, so each one checks
// the session itself (and that the request comes from this site) before touching anything.
type Context = { params: Promise<{ slot: string }> };

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request, { params }: Context) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Войдите в админку заново." }, { status: 401, headers });
  const { slot } = await params;
  if (!isImageSlot(slot)) return NextResponse.json({ error: "Неизвестное место для фото." }, { status: 404, headers });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_IMAGE_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "Файл больше 2 МБ." }, { status: 413, headers });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Выберите файл." }, { status: 400, headers });
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Файл больше 2 МБ." }, { status: 413, headers });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return NextResponse.json({ error: "Нужен файл WebP, JPEG или PNG." }, { status: 415, headers });

  await sql`
    INSERT INTO site_images (slot, mime, data, updated_at)
    VALUES (${slot}, ${mime}, decode(${Buffer.from(bytes).toString("hex")}, 'hex'), now())
    ON CONFLICT (slot) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, updated_at = now()
  `;
  await audit(admin, "upload", "image", slot);
  revalidateTag(SITE_TAG, { expire: 0 });
  return NextResponse.json({ ok: true }, { headers });
}

// Back to the bundled photo.
export async function DELETE(request: Request, { params }: Context) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Войдите в админку заново." }, { status: 401, headers });
  const { slot } = await params;
  if (!isImageSlot(slot)) return NextResponse.json({ error: "Неизвестное место для фото." }, { status: 404, headers });

  await sql`DELETE FROM site_images WHERE slot = ${slot}`;
  await audit(admin, "reset", "image", slot);
  revalidateTag(SITE_TAG, { expire: 0 });
  return NextResponse.json({ ok: true }, { headers });
}
