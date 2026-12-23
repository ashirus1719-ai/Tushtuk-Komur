import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { legalCopy, legalPaths, legalSections } from "@/lib/legal";

export default function LegalLinks({ locale, newTab }: { locale: Locale; newTab?: boolean }) {
  const copy = legalCopy[locale];
  return (
    <nav aria-label={copy.title} className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {legalSections.map((section) => (
        <Link
          key={section}
          href={`${legalPaths[locale]}#${section}`}
          target={newTab ? "_blank" : undefined}
          rel={newTab ? "noopener noreferrer" : undefined}
          className="underline decoration-current/50 underline-offset-4 hover:decoration-current"
        >
          {copy[section]}
        </Link>
      ))}
    </nav>
  );
}
