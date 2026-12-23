import Link from "next/link";
import { ClipboardList, Layers, Mountain, Truck } from "lucide-react";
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
          <Link href={`${home}#fractions`} aria-label={copy.catalogLink} title={copy.catalogLink}>
            <Layers className="header-link-icon" aria-hidden="true" />
            <span className="header-link-label">{copy.catalogLink}</span>
          </Link>
          <Link href={`${home}#export`} aria-label={copy.exportLink} title={copy.exportLink}>
            <Truck className="header-link-icon" aria-hidden="true" />
            <span className="header-link-label">{copy.exportLink}</span>
          </Link>
        </nav>
        <div className="header-actions">
          <LanguageSelect locale={locale} publicId={publicId} paths={languagePaths} />
          <Link href={`${home}#order`} className="site-button site-button-outline header-order" aria-label={copy.order} title={copy.order}>
            <ClipboardList className="header-link-icon" aria-hidden="true" />
            <span className="header-link-label">{copy.order}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
