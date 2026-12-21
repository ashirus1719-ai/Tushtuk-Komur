"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MAX_IMAGE_BYTES, type ImageSlot } from "@/lib/images";

type Props = { slot: ImageSlot; label: string; src: string; custom: boolean };

// Uploads go to a route handler (not a server action) so a photo is not squeezed through the 1 MB action limit.
export default function ImageUploader({ slot, label, src, custom }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function send(method: "POST" | "DELETE", body?: FormData) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/images/${slot}`, { method, body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage({ kind: "error", text: typeof result.error === "string" ? result.error : "Не удалось сохранить фото." });
        return;
      }
      setMessage({ kind: "ok", text: method === "POST" ? "Фото заменено." : "Возвращено стандартное фото." });
      if (input.current) input.current.value = "";
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: "Нет связи с сервером. Попробуйте ещё раз." });
    } finally {
      setBusy(false);
    }
  }

  function upload() {
    const file = input.current?.files?.[0];
    if (!file) return setMessage({ kind: "error", text: "Выберите файл." });
    if (file.size > MAX_IMAGE_BYTES) return setMessage({ kind: "error", text: "Файл больше 2 МБ." });
    const data = new FormData();
    data.set("file", file);
    void send("POST", data);
  }

  return (
    <div className="card stack">
      <h3>{label} {custom ? <span className="badge badge-ok">Своё фото</span> : <span className="badge">Стандартное</span>}</h3>
      {/* eslint-disable-next-line @next/next/no-img-element -- an admin thumbnail, not site content */}
      <img className="thumb" src={src} alt="Текущее фото" />
      <div className="field">
        <label htmlFor={`file-${slot}`}>Новое фото (WebP, JPEG или PNG, до 2 МБ)</label>
        <input id={`file-${slot}`} ref={input} type="file" accept="image/webp,image/jpeg,image/png" />
      </div>
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={upload}>{busy ? "Загружаем…" : "Заменить фото"}</button>
        {custom && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void send("DELETE")}>Вернуть стандартное</button>}
      </div>
      <p className={`form-status form-status-${message?.kind ?? "idle"}`} role={message?.kind === "error" ? "alert" : "status"} aria-live="polite">{message?.text ?? ""}</p>
    </div>
  );
}
