import Link from "next/link";
import SiteHeader from "./SiteHeader";
import { homePaths, messages, type Locale } from "@/lib/i18n";

export default function MissingPage({ locale }: { locale: Locale }) {
  const copy = messages[locale];
  return (
    <>
      <SiteHeader locale={locale} />
      <main className="site-width content-section flex-1">
        <h1 className="section-title">{copy.notFound}</h1>
        <Link href={homePaths[locale]} className="site-button site-button-primary mt-6">{copy.home}</Link>
      </main>
    </>
  );
}
