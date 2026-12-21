import { HolidayBanner, HolidayDecor } from "@/app/components/holiday/HolidayDecor";
import type { HolidayPreset } from "@/lib/holidays";

type Props = {
  preset: HolidayPreset;
  title: string;
  text: string;
  lang: "ru" | "ky";
  /** Show the normal theme instead, for comparison. */
  off?: boolean;
};

const MOCK = {
  ru: { nav: ["Фракции", "Экспорт"], order: "Заказать", hero: "Уголь с юга Кыргызстана", button: "Заказать уголь", outline: "Условия экспорта" },
  ky: { nav: ["Фракциялар", "Экспорт"], order: "Буйрутма берүү", hero: "Кыргызстандын түштүгүнөн көмүр", button: "Көмүргө буйрутма берүү", outline: "Экспорт шарттары" },
} as const;

// A small stand-in for the storefront (the real site's stylesheet is not loaded in the admin),
// wearing exactly the same holiday layer and strip as the live site.
export default function HolidayPreview({ preset, title, text, lang, off }: Props) {
  const mock = MOCK[lang];
  return (
    <div className="holiday-stage" data-holiday={off ? undefined : preset} lang={lang}>
      {!off && <HolidayBanner title={title || "…"} text={text} />}
      <div className="site-header pv-header">
        <span className="pv-brand">Түштүк көмүр</span>
        <span className="pv-nav">{mock.nav.map((item) => <span key={item}>{item}</span>)}</span>
        <span className="pv-pill">{mock.order}</span>
      </div>
      <div className="pv-hero">
        <h3>{mock.hero}</h3>
        <p>0–50 · 0–300 мм</p>
        <span className="pv-btn pv-btn-primary">{mock.button}</span>
        <span className="pv-btn">{mock.outline}</span>
      </div>
      {!off && <HolidayDecor preset={preset} contained />}
    </div>
  );
}
