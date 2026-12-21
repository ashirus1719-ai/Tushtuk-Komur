import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { getContent } from "@/lib/admin/data";
import { CONTACT_KEYS } from "@/lib/site-content";
import { ActionForm, Field, Submit } from "../../_components/forms";
import { saveContacts } from "../../actions/content";

export const metadata: Metadata = { title: "Контакты" };

export default function ContactsPage() {
  return (
    <Suspense fallback={<p className="muted">Загружаем…</p>}>
      <Contacts />
    </Suspense>
  );
}

async function Contacts() {
  await requireAdmin();
  const content = await getContent();
  return (
    <>
      <h1>Публичные контакты</h1>
      <p className="muted">Показываются посетителям на сайте. Пустое поле не выводится. Ссылки на звонок и WhatsApp сайт собирает из номера сам.</p>
      <ActionForm action={saveContacts} className="card stack">
        <div className="row">
          <Field name="phone" label="Телефон" type="tel" inputMode="tel" defaultValue={content[CONTACT_KEYS.phone].ru} maxLength={40} placeholder="+996 555 123 456" />
          <Field name="whatsapp" label="WhatsApp" type="tel" inputMode="tel" defaultValue={content[CONTACT_KEYS.whatsapp].ru} maxLength={40} placeholder="+996 555 123 456" />
          <Field name="backupPhone" label="Запасной номер" type="tel" inputMode="tel" defaultValue={content[CONTACT_KEYS.backupPhone].ru} maxLength={40} placeholder="+996 555 123 456" />
        </div>
        <div className="row">
          <Field name="addressRu" label="Адрес (рус)" defaultValue={content[CONTACT_KEYS.address].ru} maxLength={200} />
          <Field name="addressKy" label="Адрес (кырг)" defaultValue={content[CONTACT_KEYS.address].ky} maxLength={200} />
        </div>
        <Submit>Сохранить контакты</Submit>
      </ActionForm>
    </>
  );
}
