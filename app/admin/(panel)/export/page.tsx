import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getContent, listDestinations, listStations } from "@/lib/admin/data";
import { Check, ActionForm, Field, Submit } from "../../_components/forms";
import TextsForm from "../../_components/TextsForm";
import { createStation, deleteStation, updateStation } from "../../actions/stations";

export const metadata: Metadata = { title: "Экспорт" };

export default function ExportPage() {
  return (
    <Suspense fallback={<p className="muted">Загружаем…</p>}>
      <Export />
    </Suspense>
  );
}

async function Export() {
  await requireAdmin();
  const [content, stations, destinations] = await Promise.all([getContent(), listStations(), listDestinations()]);
  const uz = destinations.find((destination) => destination.code === "UZ");
  return (
    <>
      <h1>Экспорт</h1>
      <p className="muted">
        Минимальная партия и условия поставки (например «DAF до границы») меняются в разделе «Каталог и цены».
        Сейчас для экспорта: от {uz?.minTons ?? "—"} т, условия «{uz?.termsRu ?? "—"}».
      </p>

      <h2>Тексты раздела</h2>
      <TextsForm group="export" keys={["exportTitle", "exportDescription", "includedStations", "border"]} content={content} />

      <h2>Станции отправления</h2>
      <div className="grid">
        {stations.map((station) => (
          <div key={station.id} className={`card stack ${station.active ? "" : "is-off"}`}>
            <ActionForm action={updateStation} className="stack">
              <input type="hidden" name="id" value={station.id} />
              <div className="row">
                <Field name="nameRu" label="Название (рус)" defaultValue={station.nameRu} required maxLength={60} />
                <Field name="nameKy" label="Название (кырг)" defaultValue={station.nameKy} maxLength={60} />
                <Field name="sortOrder" label="Порядок" type="number" inputMode="numeric" min={0} step={1} defaultValue={station.sortOrder} required />
              </div>
              <Check name="active" label="Показывать на сайте" defaultChecked={station.active} />
              <Submit>Сохранить станцию</Submit>
            </ActionForm>
            <ActionForm action={deleteStation} confirm={`Удалить станцию «${station.nameRu}»?`} className="inline">
              <input type="hidden" name="id" value={station.id} />
              <Submit variant="danger">Удалить</Submit>
            </ActionForm>
          </div>
        ))}
      </div>
      <details className="card">
        <summary>Добавить станцию</summary>
        <ActionForm action={createStation} className="stack" resetOnSuccess>
          <div className="row">
            <Field name="nameRu" label="Название (рус)" required maxLength={60} />
            <Field name="nameKy" label="Название (кырг)" maxLength={60} hint="Пусто — как по-русски." />
            <Field name="sortOrder" label="Порядок" type="number" inputMode="numeric" min={0} step={1} defaultValue={100} required />
          </div>
          <Check name="active" label="Показывать на сайте" defaultChecked />
          <Submit>Добавить станцию</Submit>
        </ActionForm>
      </details>
    </>
  );
}
