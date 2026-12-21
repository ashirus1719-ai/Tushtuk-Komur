import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { listHolidays } from "@/lib/admin/data";
import { HOLIDAY_PRESETS, HOLIDAY_PRESET_IDS, dateToBishkekLocal, formatBishkek, holidayState, type HolidayState } from "@/lib/holidays";
import { ActionForm, Submit } from "../../_components/forms";
import HolidayEditor, { type EditorValues } from "../../_components/HolidayEditor";
import { deleteHoliday, setHolidayEnabled } from "../../actions/holidays";

export const metadata: Metadata = { title: "Праздники" };

const STATE_LABEL: Record<HolidayState, string> = {
  off: "Выключено",
  scheduled: "Ждёт начала",
  active: "Сейчас на сайте",
  ended: "Период закончился",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function HolidaysPage({ searchParams }: PageProps<"/admin/holidays">) {
  return (
    <Suspense fallback={<p className="muted">Загружаем…</p>}>
      <Holidays searchParams={searchParams} />
    </Suspense>
  );
}

async function Holidays({ searchParams }: Pick<PageProps<"/admin/holidays">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const edit = first(params.edit);
  const holidays = await listHolidays();
  const now = new Date();

  const selected = holidays.find((holiday) => String(holiday.id) === edit);
  const preset = HOLIDAY_PRESET_IDS[0];
  const defaults = HOLIDAY_PRESETS[preset].defaults;
  // A new event starts tomorrow at 00:00 Bishkek time and runs for three weeks.
  const bishkekToday = new Date(now.getTime() + 6 * 3_600_000);
  bishkekToday.setUTCHours(0, 0, 0, 0);
  const start = new Date(bishkekToday.getTime() + 24 * 3_600_000 - 6 * 3_600_000);
  const initial: EditorValues | null = selected
    ? {
        id: selected.id, preset: selected.preset, name: selected.name, titleRu: selected.titleRu, titleKy: selected.titleKy,
        textRu: selected.textRu, textKy: selected.textKy, startsAt: dateToBishkekLocal(selected.startsAt), endsAt: dateToBishkekLocal(selected.endsAt),
        enabled: selected.enabled,
      }
    : edit === "new"
      ? {
          id: null, preset, name: "", titleRu: defaults.title.ru, titleKy: defaults.title.ky, textRu: defaults.text.ru, textKy: defaults.text.ky,
          startsAt: dateToBishkekLocal(start), endsAt: dateToBishkekLocal(new Date(start.getTime() + 21 * 86_400_000)), enabled: true,
        }
      : null;

  return (
    <>
      <h1>Праздники</h1>
      <p className="muted">
        Тема включается и выключается сама в заданный период (время Бишкека, UTC+6). Выключатель вручную сразу возвращает обычную тему.
        Изменения видны на сайте в течение минуты.
      </p>

      <div className="grid">
        {holidays.map((holiday) => {
          const state = holidayState(holiday, now);
          return (
            <div key={holiday.id} className={`card stack ${state === "off" || state === "ended" ? "is-off" : ""}`}>
              <h3>
                {holiday.name} <span className={`badge ${state === "active" ? "badge-ok" : ""}`}>{STATE_LABEL[state]}</span>
              </h3>
              <p className="muted">
                {HOLIDAY_PRESETS[holiday.preset].label}: {formatBishkek(holiday.startsAt)} — {formatBishkek(holiday.endsAt)}
              </p>
              <p>{holiday.titleRu} / {holiday.titleKy}</p>
              <div className="row">
                <Link className="btn btn-primary" href={`/admin/holidays?edit=${holiday.id}`}>Изменить и посмотреть</Link>
                <ActionForm action={setHolidayEnabled} className="inline">
                  <input type="hidden" name="id" value={holiday.id} />
                  <input type="hidden" name="enabled" value={holiday.enabled ? "false" : "true"} />
                  <Submit variant={holiday.enabled ? "danger" : "primary"}>{holiday.enabled ? "Выключить" : "Включить"}</Submit>
                </ActionForm>
                <ActionForm action={deleteHoliday} confirm={`Удалить событие «${holiday.name}»?`} className="inline">
                  <input type="hidden" name="id" value={holiday.id} />
                  <Submit variant="quiet">Удалить</Submit>
                </ActionForm>
              </div>
            </div>
          );
        })}
      </div>
      {holidays.length === 0 && <p className="card">Событий пока нет.</p>}
      {!initial && <p><Link className="btn btn-primary" href="/admin/holidays?edit=new">Создать событие</Link></p>}

      {initial && (
        <section aria-labelledby="editor-title">
          <h2 id="editor-title">{initial.id === null ? "Новое событие" : `Событие: ${initial.name}`}</h2>
          <HolidayEditor key={initial.id ?? "new"} initial={initial} />
          <p><Link href="/admin/holidays">← К списку</Link></p>
        </section>
      )}
    </>
  );
}
