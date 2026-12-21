"use server";

import { redirect } from "next/navigation";
import { ADMIN_HOME, ADMIN_LOGIN, signIn, signOut } from "@/lib/admin/auth";
import { type ActionState } from "@/lib/admin/form";

export async function login(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const loginName = formData.get("login");
  const password = formData.get("password");
  if (typeof loginName !== "string" || typeof password !== "string") {
    return { status: "error", message: "Введите логин и пароль." };
  }
  const result = await signIn(loginName, password);
  if (!result.ok) return { status: "error", message: result.error };
  redirect(ADMIN_HOME);
}

export async function logout(): Promise<void> {
  await signOut();
  redirect(ADMIN_LOGIN);
}
