import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ClipboardList, FlaskConical, Layers, Mountain, TrainFront, Truck } from "lucide-react";
import SiteHeader from "./SiteHeader";
import LegalLinks from "./LegalLinks";
import OrderForm from "./OrderForm";
import MoneyAmount from "./MoneyAmount";
import { findDestination, type Assay } from "@/lib/catalog";
import { getSiteData } from "@/lib/catalog-store";
import { homePaths, messages, type Locale } from "@/lib/i18n";
import type { TextKey } from "@/lib/site-content";
import "./site-extras.css";

const fractionUseText = new Map<string, TextKey>([
  ["0-50", "fractionUseSmall"],
  ["0-300", "fractionUseLarge"],
]);

// Only the indicators the owner filled in are shown.
function SampleAssay({ assay, locale }: { assay: Assay; locale: Locale }) {
  const copy = messages[locale];
  const number = new Intl.NumberFormat(locale);
  const rows: [string, number | null, string][] = [
    [copy.ash, assay.ashPct, "%"],
    [copy.moisture, assay.moisturePct, "%"],
    [copy.sulfur, assay.sulfurPct, "%"],
    [copy.netHeat, assay.netHeat, "ккал/кг"],
    [copy.inherentMoisture, assay.inherentMoisturePct, "%"],
    [copy.volatiles, assay.volatilesPct, "%"],
    [copy.grossHeat, assay.grossHeat, "ккал/кг"],
  ];
  return (
    <dl className="assay-grid">
      {rows.filter(([, value]) => value !== null).map(([label, value, unit]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{number.format(value as number)} {unit}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function Home({ locale }: { locale: Locale }) {
  const copy = messages[locale];
  const home = homePaths[locale];
  const site = await getSiteData(locale);
  const domestic = findDestination(site.catalog, "KG");
  const abroad = findDestination(site.catalog, "UZ");
  // The recommended fraction goes first; the rest keep the owner's order.
  const fractions = [...site.catalog.fractions].sort((a, b) => Number(b.recommended) - Number(a.recommended));
  const { phone, whatsapp, backupPhone, address } = site.contacts;
  const hasContacts = Boolean(phone || whatsapp || backupPhone || address);
  return (
    <>
      <SiteHeader locale={locale} />
      <main className="flex-1">
        <section className="coal-hero" aria-labelledby="hero-title">
          <div className="hero-landscape" aria-hidden="true">
            <Image src={site.images.hero} alt="" fill sizes="100vw" preload className="coal-hero-photo" />
          </div>
          <div className="site-width hero-layout">
            <div className="hero-copy">
              <h1 id="hero-title">{site.texts.hero}</h1>
              <p>{site.texts.heroDescription}</p>
              <div className="hero-actions">
                <Link href={`${home}#order`} className="site-button site-button-primary">{copy.orderCoal}</Link>
                {abroad && <Link href={`${home}#export`} className="site-button site-button-outline">{copy.exportTerms}</Link>}
              </div>
            </div>
            <ul className="hero-fractions" aria-label={copy.catalogLink}>
              {fractions.map((fraction) => (
                <li key={fraction.code}>
                  <Link href={`${home}?fraction=${fraction.code}#order`} aria-label={copy.orderFraction(fraction.size)}>
                    <span className="hero-fraction-size">{fraction.size}</span>
                    <span className="hero-fraction-price"><MoneyAmount amount={fraction.priceKgs} currency="KGS" locale={locale} /> / т</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="fractions" className="site-width content-section">
          <div className="catalog-heading">
            <h2 className="section-title titled-section">
              <Layers className="section-icon" aria-hidden="true" />
              <span>{site.texts.catalog}</span>
            </h2>
            {domestic && abroad && (
              <p className="mt-3 max-w-xl text-seam">{copy.catalogMinimums(domestic.minTons, abroad.minTons)}</p>
            )}
          </div>
          <ul className="catalog-list">
            {fractions.map((f) => {
              const useText = fractionUseText.get(f.code);
              return (
                <li key={f.code} className="fraction-card">
                  <h3>
                    {f.size}
                    {f.recommended && <span className="fraction-badge">{copy.recommended}</span>}
                  </h3>
                  {useText && <p className="text-sm text-seam">{site.texts[useText]}</p>}
                  <dl className="fraction-prices">
                    <div>
                      <dt>{copy.domesticDelivery}</dt>
                      <dd><MoneyAmount amount={f.priceKgs} currency="KGS" locale={locale} /> <span className="price-unit">/ т</span></dd>
                    </div>
                    {abroad && (
                      <div>
                        <dt>{copy.exportDelivery}</dt>
                        <dd><MoneyAmount amount={f.priceUsd} currency="USD" locale={locale} /> <span className="price-unit">/ т</span></dd>
                      </div>
                    )}
                  </dl>
                  <div className="fraction-card-footer">
                    <Link href={`${home}?fraction=${f.code}#order`} className="site-button site-button-outline" aria-label={copy.orderFraction(f.size)}>
                      {copy.order}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {site.primaryAssay && (
            <section className="sample-assay" aria-labelledby="sample-title">
              <h3 id="sample-title" className="titled-section">
                <FlaskConical className="section-icon" aria-hidden="true" />
                <span>{copy.sampleTitle}</span>
              </h3>
              <p className="mt-1 text-sm text-seam">{site.texts.sampleDescription}</p>
              <SampleAssay assay={site.primaryAssay} locale={locale} />
            </section>
          )}
        </section>

        {abroad && (
          <section id="export" className="export-section">
            <div className="export-hero">
              <div className="export-landscape" aria-hidden="true">
                <Image src={site.images.export} alt="" fill sizes="100vw" />
              </div>
              <div className="site-width export-heading">
                <div>
                  <h2 className="section-title titled-section">
                    <Truck className="section-icon" aria-hidden="true" />
                    <span>{site.texts.exportTitle}</span>
                  </h2>
                  <p>{site.texts.exportDescription}</p>
                </div>
                <Link href={`${home}?destination=${abroad.code}#order`} className="site-button site-button-primary">{copy.calculateExport}</Link>
              </div>
            </div>
            <div className="site-width export-stations">
              {site.exportStations.length > 0 && (
                <>
                  <h3 className="titled-section">
                    <TrainFront className="section-icon" aria-hidden="true" />
                    <span>{copy.stations}</span>
                  </h3>
                  <ul>
                    {site.exportStations.map((station) => <li key={station}>{station}</li>)}
                  </ul>
                </>
              )}
              <p className="text-sm text-seam">{site.texts.includedStations}</p>
              <p className="mt-2 text-sm text-seam">{site.texts.border}</p>
            </div>
          </section>
        )}

        <section id="order" className="site-width content-section">
          <h2 className="section-title titled-section">
            <ClipboardList className="section-icon" aria-hidden="true" />
            <span>{copy.placeOrder}</span>
          </h2>
          <p className="mt-2 max-w-xl text-seam">{site.texts.formIntro}</p>
          <Suspense fallback={<p className="mt-8 text-seam">{copy.formLoading}</p>}>
            <OrderForm locale={locale} />
          </Suspense>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-width footer-layout">
          <p className="brand-name"><Mountain className="brand-mark" aria-hidden="true" strokeWidth={1.65} />Түштүк көмүр</p>
          {hasContacts && (
            <p className="footer-contacts">
              {phone && <a href={phone.href}>{copy.phone}: {phone.text}</a>}
              {whatsapp && <a href={whatsapp.href} rel="noopener noreferrer" target="_blank">WhatsApp {whatsapp.text}</a>}
              {backupPhone && <a href={backupPhone.href}>{copy.backupPhoneLabel}: {backupPhone.text}</a>}
              {address && <span>{address}</span>}
            </p>
          )}
          <LegalLinks locale={locale} />
        </div>
      </footer>
    </>
  );
}
