"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Заявки" },
  { href: "/admin/catalog", label: "Каталог и цены" },
  { href: "/admin/export", label: "Экспорт" },
  { href: "/admin/content", label: "Тексты и фото" },
  { href: "/admin/contacts", label: "Контакты" },
  { href: "/admin/holidays", label: "Праздники" },
  { href: "/admin/payment-tests", label: "Тест Finik" },
] as const;

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="tabs" aria-label="Разделы админки">
      {ITEMS.map((item) => {
        const current = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined} prefetch={false}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
