import type { Metadata } from "next";
import { ActionForm, Field, Submit } from "../_components/forms";
import { login } from "../actions/auth";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <main className="login">
      <h1>Түштүк көмүр</h1>
      <p className="muted">Вход в панель управления сайтом</p>
      <ActionForm action={login} className="card stack">
        <Field name="login" label="Логин" required maxLength={64} autoComplete="username" />
        <Field name="password" label="Пароль" type="password" required maxLength={200} autoComplete="current-password" />
        <Submit pending="Входим…">Войти</Submit>
      </ActionForm>
    </main>
  );
}
