import type { Metadata } from "next";
import { Golos_Text } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { homePaths, messages, type Locale } from "@/lib/i18n";
import { getActiveHoliday } from "@/lib/holidays-store";
import { HolidayBanner, HolidayDecor } from "./holiday/HolidayDecor";
import PaymentTestShortcut from "./PaymentTestShortcut";
import "../globals.css";

// "cyrillic-ext" carries the Kyrgyz letters ү, ө, ң.
const golos = Golos_Text({
  variable: "--font-golos",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
});

export function siteMetadata(locale: Locale): Metadata {
  const { title, description } = messages[locale];
  return { title, description, alternates: { canonical: homePaths[locale], languages: homePaths } };
}

// A holiday is decoration: if it cannot be read, the site simply wears its normal theme.
async function currentHoliday(locale: Locale) {
  try {
    return await getActiveHoliday(locale);
  } catch (error) {
    unstable_rethrow(error);
    console.error("[HOLIDAY]", error instanceof Error ? error.message : "Unknown error");
    return null;
  }
}

// Read inside <Suspense> so the holiday never blocks the shared app shell. The site-wide gold
// accents hang off the marker below (body:has(...)), so no attribute on <body> is needed.
async function HolidayLayers({ locale }: { locale: Locale }) {
  const holiday = await currentHoliday(locale);
  if (!holiday) return null;
  return (
    <>
      <span hidden data-holiday-active={holiday.preset} />
      <HolidayDecor preset={holiday.preset} />
      <HolidayBanner title={holiday.title} text={holiday.text} />
    </>
  );
}

export default function SiteDocument({ children, locale }: { children: ReactNode; locale: Locale }) {
  return (
    <html lang={locale} className={`${golos.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <PaymentTestShortcut />
        <Suspense fallback={null}>
          <HolidayLayers locale={locale} />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
