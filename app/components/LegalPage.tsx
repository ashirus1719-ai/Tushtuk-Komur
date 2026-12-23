import type { Metadata } from "next";
import { getSiteData } from "@/lib/catalog-store";
import { messages, type Locale } from "@/lib/i18n";
import { bankTransferDetails, legalCopy, legalPaths, merchantDetails } from "@/lib/legal";
import SiteHeader from "./SiteHeader";
import LegalLinks from "./LegalLinks";

export function legalMetadata(locale: Locale): Metadata {
  return {
    title: `${legalCopy[locale].title} · Түштүк көмүр`,
    alternates: { canonical: legalPaths[locale], languages: legalPaths },
  };
}

export default async function LegalPage({ locale }: { locale: Locale }) {
  const copy = legalCopy[locale];
  const { contacts } = await getSiteData(locale);
  const merchant = [
    [copy.name, merchantDetails.name[locale]],
    [copy.taxId, merchantDetails.taxId],
    [copy.registration, `№ ${merchantDetails.registrationNumber} · ${merchantDetails.registrationDate}`],
    [copy.legalAddress, merchantDetails.legalAddress[locale]],
    [copy.businessAddress, merchantDetails.businessAddress[locale]],
  ];
  const bank = bankTransferDetails;
  const beneficiary = [
    [copy.beneficiary, bank.beneficiary],
    [copy.beneficiaryAccount, bank.beneficiaryAccount],
  ];
  const transfers = [
    {
      title: copy.kgsTransfer,
      fields: [
        ...beneficiary,
        [copy.beneficiaryBank, copy.kgsBank],
        ["БИК", bank.kgs.bic],
        [copy.bankAddress, copy.kgsBankAddress],
      ],
    },
    {
      title: copy.usdTransfer,
      fields: [
        ...beneficiary,
        [copy.beneficiaryBank, bank.usd.bank],
        [copy.bankAddress, copy.usdBankAddress],
        [copy.bankSwift, bank.usd.swift],
        [copy.correspondentAccount, bank.usd.correspondentAccount],
        [copy.intermediaryBank, `${bank.usd.intermediaryBank}, ${copy.intermediaryCity} · SWIFT ${bank.usd.intermediarySwift}`],
        [copy.onwardBank, `${bank.usd.correspondentBank} · SWIFT ${bank.usd.correspondentSwift}`],
      ],
    },
  ];

  return (
    <>
      <SiteHeader locale={locale} languagePaths={legalPaths} />
      <main className="site-width content-section max-w-3xl flex-1">
        <h1 className="section-title">{copy.title}</h1>
        <LegalLinks locale={locale} />
        <div className="order-details mt-6 divide-y divide-rule px-5 sm:px-8">
          <section id="seller" className="py-6" aria-labelledby="seller-title">
            <h2 id="seller-title" className="font-serif text-2xl">{copy.seller}</h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              {merchant.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-seam">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <dt className="text-seam">{copy.email}</dt>
              <dd className="wrap-break-word">
                <a href={`mailto:${merchantDetails.email}`} className="underline underline-offset-4">{merchantDetails.email}</a>
              </dd>
              {contacts.phone && (
                <>
                  <dt className="text-seam">{messages[locale].phone}</dt>
                  <dd><a href={contacts.phone.href} className="underline underline-offset-4">{contacts.phone.text}</a></dd>
                </>
              )}
              {contacts.whatsapp && (
                <>
                  <dt className="text-seam">WhatsApp</dt>
                  <dd><a href={contacts.whatsapp.href} className="underline underline-offset-4">{contacts.whatsapp.text}</a></dd>
                </>
              )}
            </dl>
          </section>
          <section id="bank" className="space-y-4 py-6" aria-labelledby="bank-title">
            <h2 id="bank-title" className="font-serif text-2xl">{copy.bank}</h2>
            <p className="text-sm text-seam">{copy.bankIntro}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {transfers.map(({ title, fields }) => (
                <section key={title} className="min-w-0 rounded-xl border border-rule bg-ash/50 p-4">
                  <h3 className="font-semibold">{title}</h3>
                  <dl className="mt-3 space-y-2.5 text-sm">
                    {fields.map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-seam">{label}</dt>
                        <dd className="wrap-anywhere tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </section>
          {(["offer", "privacy", "refunds"] as const).map((section) => (
            <section id={section} key={section} className="space-y-3 py-6" aria-labelledby={`${section}-title`}>
              <h2 id={`${section}-title`} className="font-serif text-2xl">{copy[section]}</h2>
              {copy[`${section}Text`].map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
