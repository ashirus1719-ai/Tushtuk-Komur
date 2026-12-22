"use client";

import { useId, useState } from "react";
import { HOLIDAY_PRESETS, HOLIDAY_PRESET_IDS, type HolidayPreset } from "@/lib/holidays";
import StyledSelect from "@/app/components/StyledSelect";
import { saveHoliday } from "../actions/holidays";
import { ActionForm, Check, Field, Submit } from "./forms";
import HolidayPreview from "./HolidayPreview";

export type EditorValues = {
  id: number | null;
  preset: HolidayPreset;
  name: string;
  titleRu: string;
  titleKy: string;
  textRu: string;
  textKy: string;
  /** "YYYY-MM-DDTHH:mm" in Asia/Bishkek. */
  startsAt: string;
  endsAt: string;
  enabled: boolean;
};

// Create or edit one event. The preview beside the form updates as you type and is the same
// markup the site uses, in both languages.
export default function HolidayEditor({ initial }: { initial: EditorValues }) {
  const presetId = useId();
  const [preset, setPreset] = useState(initial.preset);
  const [titleRu, setTitleRu] = useState(initial.titleRu);
  const [titleKy, setTitleKy] = useState(initial.titleKy);
  const [textRu, setTextRu] = useState(initial.textRu);
  const [textKy, setTextKy] = useState(initial.textKy);
  const [off, setOff] = useState(false);
  const [paused, setPaused] = useState(false);

  return (
    <div className="editor">
      <ActionForm action={saveHoliday} className="card stack" resetOnSuccess={initial.id === null}>
        {initial.id !== null && <input type="hidden" name="id" value={initial.id} />}
        <Field name="name" label="Название события (для себя)" defaultValue={initial.name} required maxLength={80} />
        <div className="field">
          <label htmlFor={presetId}>Пресет</label>
          <StyledSelect
            id={presetId}
            name="preset"
            label="Пресет"
            describedBy={`${presetId}-hint`}
            value={preset}
            onValueChange={(value) => setPreset(value as HolidayPreset)}
            options={HOLIDAY_PRESET_IDS.map((id) => ({ value: id, label: HOLIDAY_PRESETS[id].label }))}
          />
          <span className="field-hint" id={`${presetId}-hint`}>{HOLIDAY_PRESETS[preset].description}</span>
        </div>
        <div className="row">
          <Field name="titleRu" label="Заголовок (рус)" value={titleRu} onValueChange={setTitleRu} required maxLength={100} />
          <Field name="titleKy" label="Заголовок (кырг)" value={titleKy} onValueChange={setTitleKy} required maxLength={100} />
        </div>
        <div className="row">
          <Field name="textRu" label="Текст (рус)" multiline value={textRu} onValueChange={setTextRu} maxLength={240} />
          <Field name="textKy" label="Текст (кырг)" multiline value={textKy} onValueChange={setTextKy} maxLength={240} />
        </div>
        <div className="row">
          <Field name="startsAt" label="Включить (время Бишкека)" type="datetime-local" defaultValue={initial.startsAt} required />
          <Field name="endsAt" label="Выключить (время Бишкека)" type="datetime-local" defaultValue={initial.endsAt} required />
        </div>
        <Check name="enabled" label="Включено" defaultChecked={initial.enabled} hint="Снимите галочку, чтобы выключить вручную: сайт сразу вернётся к обычной теме, даже внутри периода." />
        <Submit>{initial.id === null ? "Создать событие" : "Сохранить событие"}</Submit>
      </ActionForm>

      <section className={`card stack ${paused ? "is-paused" : ""}`} aria-label="Предпросмотр">
        <h3>Предпросмотр</h3>
        <div className="row">
          <button type="button" className="btn btn-quiet" aria-pressed={off} onClick={() => setOff((value) => !value)}>
            {off ? "Показать праздничную тему" : "Сравнить с обычной темой"}
          </button>
          <button type="button" className="btn btn-quiet" aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
            {paused ? "Запустить анимацию" : "Остановить анимацию"}
          </button>
        </div>
        <HolidayPreview preset={preset} title={titleRu} text={textRu} lang="ru" off={off} />
        <HolidayPreview preset={preset} title={titleKy} text={textKy} lang="ky" off={off} />
        <p className="field-hint">
          Если у посетителя в системе включено «уменьшить движение», снег и мерцание отключаются сами.
        </p>
      </section>
    </div>
  );
}
