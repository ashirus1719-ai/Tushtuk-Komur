import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listAssays, listDestinations, listFractions } from "@/lib/admin/data";
import { Check, ActionForm, Field, Select, Submit } from "../../_components/forms";
import { createFraction, deleteAssay, saveAssay, updateDestination, updateFraction } from "../../actions/catalog";

export const metadata: Metadata = { title: "Каталог и цены" };

export default function CatalogPage() {
  return (
    <Suspense fallback={<p className="muted">Загружаем каталог…</p>}>
      <Catalog />
    </Suspense>
  );
}

async function Catalog() {
  await requireAdmin();
  const [fractions, destinations, assays] = await Promise.all([listFractions(), listDestinations(), listAssays()]);
  const fractionOptions = [
    { value: "", label: "Общий образец (не привязан к фракции)" },
    ...fractions.map((fraction) => ({ value: fraction.code, label: fraction.nameRu })),
  ];

  return (
    <>
      <h1>Каталог и цены</h1>
      <p className="muted">
        Цена из каталога одинаково применяется на витрине, в форме заказа и при проверке заявки на сервере.
        Уже сохранённые заявки остаются с прежними суммами.
      </p>

      <section aria-labelledby="fractions-title">
        <h2 id="fractions-title">Фракции</h2>
        <div className="grid">
          {fractions.map((fraction) => (
            <ActionForm key={fraction.code} action={updateFraction} className={`card stack ${fraction.active ? "" : "is-off"}`}>
              <input type="hidden" name="code" value={fraction.code} />
              <h3>
                {fraction.nameRu}
                {fraction.recommended && <span className="badge badge-ok">Рекомендуем</span>}
                {!fraction.active && <span className="badge">Отключена</span>}
              </h3>
              <div className="row">
                <Field name="nameRu" label="Название (рус)" defaultValue={fraction.nameRu} required maxLength={60} />
                <Field name="nameKy" label="Название (кырг)" defaultValue={fraction.nameKy} required maxLength={60} />
              </div>
              <div className="row">
                <Field name="priceKgs" label="Цена, сом за тонну" type="number" inputMode="numeric" min={1} step={1} defaultValue={fraction.priceKgs} required />
                <Field name="priceUsd" label="Цена, $ за тонну" type="number" inputMode="numeric" min={1} step={1} defaultValue={fraction.priceUsd} required />
                <Field name="sortOrder" label="Порядок" type="number" inputMode="numeric" min={0} step={1} defaultValue={fraction.sortOrder} required />
              </div>
              <div className="row">
                <Check name="active" label="Продаётся" defaultChecked={fraction.active} hint="Отключённая фракция пропадает с сайта; старые заявки по ней остаются." />
                <Check name="recommended" label="Рекомендуемая" defaultChecked={fraction.recommended} hint="Только одна. Показывается первой на главной." />
              </div>
              <Submit>Сохранить фракцию</Submit>
            </ActionForm>
          ))}
        </div>

        <details className="card">
          <summary>Добавить фракцию</summary>
          <ActionForm action={createFraction} className="stack" resetOnSuccess>
            <Field name="code" label="Код" required maxLength={16} hint="Латиница, цифры, дефис. Например 0-50. Потом не меняется." />
            <div className="row">
              <Field name="nameRu" label="Название (рус)" required maxLength={60} />
              <Field name="nameKy" label="Название (кырг)" required maxLength={60} />
            </div>
            <div className="row">
              <Field name="priceKgs" label="Цена, сом за тонну" type="number" inputMode="numeric" min={1} step={1} required />
              <Field name="priceUsd" label="Цена, $ за тонну" type="number" inputMode="numeric" min={1} step={1} required />
              <Field name="sortOrder" label="Порядок" type="number" inputMode="numeric" min={0} step={1} defaultValue={100} required />
            </div>
            <div className="row">
              <Check name="active" label="Продаётся" defaultChecked />
              <Check name="recommended" label="Рекомендуемая" />
            </div>
            <Submit>Добавить фракцию</Submit>
          </ActionForm>
        </details>
      </section>

      <section aria-labelledby="destinations-title">
        <h2 id="destinations-title">Направления и минимальные партии</h2>
        <p className="muted">Кыргызстан считается в сомах, Узбекистан (экспорт, DAF) в долларах. Минимальная партия проверяется и в форме, и на сервере.</p>
        <div className="grid">
          {destinations.map((destination) => (
            <ActionForm key={destination.code} action={updateDestination} className={`card stack ${destination.active ? "" : "is-off"}`}>
              <input type="hidden" name="code" value={destination.code} />
              <h3>{destination.nameRu} <span className="badge">{destination.currency === "KGS" ? "сомы" : "доллары"}</span></h3>
              <div className="row">
                <Field name="nameRu" label="Название (рус)" defaultValue={destination.nameRu} required maxLength={60} />
                <Field name="nameKy" label="Название (кырг)" defaultValue={destination.nameKy} required maxLength={60} />
              </div>
              <div className="row">
                <Field name="termsRu" label="Условия (рус)" defaultValue={destination.termsRu} required maxLength={120} hint="Например: DAF до границы" />
                <Field name="termsKy" label="Условия (кырг)" defaultValue={destination.termsKy} required maxLength={120} />
              </div>
              <Field name="minTons" label="Минимальная партия, тонн" type="number" inputMode="decimal" min={0.01} step={0.01} defaultValue={destination.minTons} required />
              <Check name="active" label="Принимаем заявки" defaultChecked={destination.active} />
              <Submit>Сохранить направление</Submit>
            </ActionForm>
          ))}
        </div>
      </section>

      <section aria-labelledby="assays-title">
        <h2 id="assays-title">Лабораторные показатели</h2>
        <p className="muted">
          Если образец привязан к рекомендуемой фракции, на главной показывается он; иначе общий образец. Пустое поле на сайте не выводится.
        </p>
        <div className="grid">
          {assays.map((assay) => (
            <div key={assay.id} className="card stack">
              <ActionForm action={saveAssay} className="stack">
                <input type="hidden" name="id" value={assay.id} />
                <AssayFields assay={assay} options={fractionOptions} />
                <Submit>Сохранить показатели</Submit>
              </ActionForm>
              <ActionForm action={deleteAssay} confirm="Удалить образец?" className="inline">
                <input type="hidden" name="id" value={assay.id} />
                <Submit variant="danger">Удалить образец</Submit>
              </ActionForm>
            </div>
          ))}
        </div>
        <details className="card">
          <summary>Добавить образец</summary>
          <ActionForm action={saveAssay} className="stack" resetOnSuccess>
            <AssayFields options={fractionOptions} />
            <Submit>Добавить образец</Submit>
          </ActionForm>
        </details>
      </section>
    </>
  );
}

type AssayValues = Awaited<ReturnType<typeof listAssays>>[number];

function AssayFields({ assay, options }: { assay?: AssayValues; options: { value: string; label: string }[] }) {
  return (
    <>
      <div className="row">
        <Field name="name" label="Название образца" defaultValue={assay?.name} required maxLength={80} />
        <Select name="fractionCode" label="Фракция" defaultValue={assay?.fractionCode ?? ""} options={options} />
      </div>
      <div className="row">
        <Field name="ashPct" label="Зольность, %" type="number" inputMode="decimal" step="0.01" min={0} max={100} defaultValue={assay?.ashPct} />
        <Field name="moisturePct" label="Влага, %" type="number" inputMode="decimal" step="0.01" min={0} max={100} defaultValue={assay?.moisturePct} />
        <Field name="inherentMoisturePct" label="Внутренняя влага, %" type="number" inputMode="decimal" step="0.01" min={0} max={100} defaultValue={assay?.inherentMoisturePct} />
      </div>
      <div className="row">
        <Field name="volatilesPct" label="Летучие вещества, %" type="number" inputMode="decimal" step="0.01" min={0} max={100} defaultValue={assay?.volatilesPct} />
        <Field name="sulfurPct" label="Сера, %" type="number" inputMode="decimal" step="0.001" min={0} max={100} defaultValue={assay?.sulfurPct} />
      </div>
      <div className="row">
        <Field name="netHeat" label="Низшая теплота, ккал/кг" type="number" inputMode="numeric" step={1} min={0} max={15000} defaultValue={assay?.netHeat} />
        <Field name="grossHeat" label="Высшая теплота, ккал/кг" type="number" inputMode="numeric" step={1} min={0} max={15000} defaultValue={assay?.grossHeat} />
      </div>
    </>
  );
}
