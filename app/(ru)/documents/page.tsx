import LegalPage, { legalMetadata } from "@/app/components/LegalPage";

export const metadata = legalMetadata("ru");

export default function Page() {
  return <LegalPage locale="ru" />;
}
