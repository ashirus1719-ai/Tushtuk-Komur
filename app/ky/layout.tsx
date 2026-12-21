import type { ReactNode } from "react";
import SiteDocument, { siteMetadata } from "../components/SiteDocument";

export const metadata = siteMetadata("ky");

export default function Layout({ children }: { children: ReactNode }) {
  return <SiteDocument locale="ky">{children}</SiteDocument>;
}
