"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { homePaths, messages, orderPath, type Locale } from "@/lib/i18n";
import StyledSelect from "./StyledSelect";

export default function LanguageSelect({ locale, publicId }: { locale: Locale; publicId?: string }) {
  const router = useRouter();

  function changeLanguage(value: string) {
    if ((value !== "ru" && value !== "ky") || value === locale) return;
    const path = publicId ? orderPath(value, publicId) : homePaths[value];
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
