import Link from "next/link";
import { Mountain } from "lucide-react";
import { homePaths, messages, type Locale } from "@/lib/i18n";
import LanguageSelect from "./LanguageSelect";

export default function SiteHeader({ locale, publicId, languagePaths }: {
  locale: Locale;
  publicId?: string;
  languagePaths?: Readonly<Record<Locale, string>>;
}) {
  const copy = messages[locale];
  const home = homePaths[locale];
  return (
    <header className="site-header">
      <div className="site-width header-layout">
        <Link href={home} className="brand-name">
          <Mountain className="brand-mark" aria-hidden="true" strokeWidth={1.65} />
          Түштүк көмүр
        </Link>
        <nav aria-label={copy.sections} className="header-nav">
          <Link href={`${home}#fractions`}>{copy.catalogLink}</Link>
          <Link href={`${home}#export`}>{copy.exportLink}</Link>
        </nav>
        <div className="header-actions">
          <LanguageSelect locale={locale} publicId={publicId} paths={languagePaths} />
          <Link href={`${home}#order`} className="site-button site-button-outline header-order">{copy.order}</Link>
        </div>
      </div>
    </header>
  );
}
