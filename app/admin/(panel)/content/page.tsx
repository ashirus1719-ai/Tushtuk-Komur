import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getContent, listImages } from "@/lib/admin/data";
import { DEFAULT_IMAGES } from "@/lib/catalog-store";
import { IMAGE_SLOT_LABELS } from "@/lib/images";
import ImageUploader from "../../_components/ImageUploader";
import TextsForm from "../../_components/TextsForm";

export const metadata: Metadata = { title: "Тексты и фото" };

export default function ContentPage() {
  return (
    <Suspense fallback={<p className="muted">Загружаем…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireAdmin();
  const [content, images] = await Promise.all([getContent(), listImages()]);
  return (
    <>
      <h1>Тексты и фото главной</h1>
      <p className="muted">Только обычный текст: разметка, стили и скрипты здесь не принимаются.</p>
      <TextsForm group="home" keys={["hero", "heroDescription", "catalog", "fractionUseSmall", "fractionUseLarge", "sampleDescription", "formIntro"]} content={content} />

      <h2>Фото</h2>
      <div className="grid">
        {images.map((image) => (
          <ImageUploader
            key={image.slot}
            slot={image.slot}
            label={IMAGE_SLOT_LABELS[image.slot]}
            custom={image.custom}
            src={image.custom ? `/media/${image.slot}/${image.version}` : DEFAULT_IMAGES[image.slot]}
          />
        ))}
      </div>
    </>
  );
}
