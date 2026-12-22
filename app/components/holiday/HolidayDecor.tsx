import type { ComponentType } from "react";
import { Snowflake } from "lucide-react";
import type { HolidayPreset } from "@/lib/holidays";
import NewYear from "./NewYear";
import "./holiday.css";

// One entry per preset. A new holiday is a new component here plus a CSS block in holiday.css
// and an entry in HOLIDAY_PRESETS (lib/holidays.ts) and in the database check constraint.
const LOOKS: Record<HolidayPreset, ComponentType> = {
  "new-year": NewYear,
};

/** The decorative layer. Never receives clicks, is hidden from assistive technology. */
export function HolidayDecor({ preset, contained = false }: { preset: HolidayPreset; contained?: boolean }) {
  const Look = LOOKS[preset];
  return (
    <div className={contained ? "holiday-layer is-contained" : "holiday-layer"} aria-hidden="true">
      <Look />
    </div>
  );
}

/** A slim greeting strip above the header. Plain text only. */
export function HolidayBanner({ title, text }: { title: string; text: string }) {
  return (
    <div className="holiday-banner">
      <p>
        <strong><Snowflake className="holiday-banner-icon" aria-hidden="true" size={16} strokeWidth={1.8} />{title}</strong>
        {text ? <span> {text}</span> : null}
      </p>
    </div>
  );
}
