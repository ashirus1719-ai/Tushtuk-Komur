"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { homePaths, messages, orderPath, type Locale } from "@/lib/i18n";
import StyledSelect from "./StyledSelect";

export default function LanguageSelect({ locale, publicId, paths }: {
  locale: Locale;
  publicId?: string;
  paths?: Readonly<Record<Locale, string>>;
}) {
  const router = useRouter();

  function changeLanguage(value: string) {
    if ((value !== "ru" && value !== "ky") || value === locale) return;
    const defaultPath = publicId ? orderPath(value, publicId) : homePaths[value];
    const path = paths?.[value] ?? defaultPath;
    router.push(path + window.location.search + window.location.hash);
  }

  return (
    <StyledSelect
      wrapperClassName="language-select"
      leadingIcon={<Globe aria-hidden="true" size={16} strokeWidth={1.8} />}
      label={messages[locale].language}
      value={locale}
      onValueChange={changeLanguage}
      options={[{ value: "ru", lang: "ru", label: "Русский" }, { value: "ky", lang: "ky", label: "Кыргызча" }]}
    />
  );
}
