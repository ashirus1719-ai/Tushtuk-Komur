import type { ContentValue } from "@/lib/admin/data";
import { TEXT_FIELDS, defaultText, type TextKey } from "@/lib/site-content";
import { saveTexts } from "../actions/content";
import { ActionForm, Field, Submit } from "./forms";

// The built-in text is the placeholder: an empty field means "keep the standard wording".
export default function TextsForm({ group, keys, content }: { group: string; keys: readonly TextKey[]; content: Record<string, ContentValue> }) {
  return (
    <ActionForm action={saveTexts} className="card stack">
      <input type="hidden" name="group" value={group} />
      {keys.map((key) => {
        const field = TEXT_FIELDS[key];
        const saved = content[`text.${key}`];
        return (
          <fieldset key={key} className="pair">
            <legend>{field.label}</legend>
            <div className="row">
              <Field name={`${key}.ru`} label="Русский" multiline={field.multiline} defaultValue={saved.ru} maxLength={field.max} placeholder={defaultText(key, "ru")} />
              <Field name={`${key}.ky`} label="Кыргызча" multiline={field.multiline} defaultValue={saved.ky} maxLength={field.max} placeholder={defaultText(key, "ky")} />
            </div>
          </fieldset>
        );
      })}
      <p className="field-hint">Пустое поле возвращает стандартный текст (он виден серым).</p>
      <Submit>Сохранить тексты</Submit>
    </ActionForm>
  );
}
