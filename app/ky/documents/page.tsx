import LegalPage, { legalMetadata } from "@/app/components/LegalPage";

export const metadata = legalMetadata("ky");

export default function Page() {
  return <LegalPage locale="ky" />;
}
