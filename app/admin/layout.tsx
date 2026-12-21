import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./admin.css";

// A root layout of its own: the admin shares nothing with the public site's theme or holidays.
export const metadata: Metadata = {
  title: { default: "Админка — Түштүк көмүр", template: "%s — Админка" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="admin">{children}</body>
    </html>
  );
}
