"use client";

import { ChevronDown, Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { homePaths, messages, orderPath, type Locale } from "@/lib/i18n";

export default function LanguageSelect({ locale, publicId }: { locale: Locale; publicId?: string }) {
  const router = useRouter();

  function changeLanguage(value: string) {
    if ((value !== "ru" && value !== "ky") || value === locale) return;
    const path = publicId ? orderPath(value, publicId) : homePaths[value];
    router.push(path + window.location.search + window.location.hash);
  }

  return (
    <div className="language-select">
      <Globe className="language-select-icon" aria-hidden="true" size={16} strokeWidth={1.8} />
      <select
        key={locale}
        aria-label={messages[locale].language}
        defaultValue={locale}
        onChange={(event) => changeLanguage(event.target.value)}
      >
        <option value="ru" lang="ru">Русский</option>
        <option value="ky" lang="ky">Кыргызча</option>
      </select>
      <ChevronDown className="language-select-arrow" aria-hidden="true" size={14} strokeWidth={1.8} />
    </div>
  );
}
