import Link from "next/link";
import { homePaths, messages, oppositeLocale, orderPath, type Locale } from "@/lib/i18n";

export default function SiteHeader({ locale, publicId }: { locale: Locale; publicId?: string }) {
  const copy = messages[locale];
  const home = homePaths[locale];
  const alternate = oppositeLocale[locale];
  const alternatePath = publicId ? orderPath(alternate, publicId) : homePaths[alternate];
  return (
    <header className="site-header">
      <div className="site-width header-layout">
        <Link href={home} className="brand-name">
          <span className="brand-mark" aria-hidden="true" />
          Түштүк көмүр
        </Link>
        <nav aria-label={copy.sections} className="header-nav">
          <Link href={`${home}#fractions`}>{copy.catalogLink}</Link>
          <Link href={`${home}#export`}>{copy.exportLink}</Link>
        </nav>
        <div className="header-actions">
          <Link href={alternatePath} hrefLang={alternate} lang={alternate} className="language-link">
            {alternate === "ky" ? "Кыргызча" : "Русский"}
          </Link>
          <Link href={`${home}#order`} className="site-button site-button-outline header-order">{copy.order}</Link>
        </div>
      </div>
    </header>
  );
}
