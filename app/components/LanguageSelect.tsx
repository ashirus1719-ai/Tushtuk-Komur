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
      key={locale}
      wrapperClassName="language-select"
      leadingIcon={<Globe className="language-select-icon" aria-hidden="true" size={16} strokeWidth={1.8} />}
      aria-label={messages[locale].language}
      defaultValue={locale}
      onChange={(event) => changeLanguage(event.target.value)}
    >
      <option value="ru" lang="ru">Русский</option>
      <option value="ky" lang="ky">Кыргызча</option>
    </StyledSelect>
  );
}
