"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { findDestination, findFraction, type Catalog, type CatalogDestination } from "@/lib/catalog";
import { formatMoney, quote } from "@/lib/pricing";
import { messages, orderPath, type Locale } from "@/lib/i18n";
import { normalizeOrderPhone, orderPhoneInput } from "@/lib/order-phone";
import MoneyAmount from "./MoneyAmount";
import StyledSelect from "./StyledSelect";

const field =
  "order-field";

type Props = { locale: Locale; catalog: Catalog };

// The catalog arrives from the server (OrderForm.tsx). The same quote() runs here for the preview
// and on the server for the order, against the database, so the two cannot drift apart.
export default function OrderFormClient({ locale, catalog }: Props) {
  const params = useSearchParams();
  const fraction =
    findFraction(catalog, params.get("fraction") ?? "") ?? catalog.fractions.find((item) => item.recommended) ?? catalog.fractions[0];
  const destination = findDestination(catalog, params.get("destination") ?? "") ?? catalog.destinations[0];
  if (!fraction || !destination) return <p className="mt-8 text-seam">{messages[locale].orderFailed}</p>;
  return (
    <Form
      key={`${fraction.code}-${destination.code}`}
      initialCatalog={catalog}
      initialFraction={fraction.code}
      initialDestination={destination}
      locale={locale}
    />
  );
}

function Form({ initialCatalog, initialFraction, initialDestination, locale }: {
  initialCatalog: Catalog; initialFraction: string; initialDestination: CatalogDestination; locale: Locale;
}) {
  const router = useRouter();
  const fractionId = useId();
  const destinationId = useId();
  const copy = messages[locale];
  // Replaced by the server's fresh prices if they changed while the form was open.
  const [catalog, setCatalog] = useState(initialCatalog);
  const [fraction, setFraction] = useState(initialFraction);
  const [destinationCode, setDestinationCode] = useState(initialDestination.code);
  const [tons, setTons] = useState(String(initialDestination.minTons));
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const destination = findDestination(catalog, destinationCode) ?? catalog.destinations[0];
  const q = quote(catalog, fraction, destination.code, Number(tons));
  const quantityError = copy.invalidQuantity(destination.minTons);
  const exportOrder = destination.code === "UZ";
  const contactPhone = normalizeOrderPhone(phone, destination.code);
  const phoneError = phoneTouched && !contactPhone
    ? (exportOrder ? copy.exportPhoneError : copy.errors.phone)
    : "";

  function changeDestination(code: string) {
    const next = findDestination(catalog, code);
    if (!next) return;
    if (Number(tons) === destination.minTons) setTons(String(next.minTons));
    setDestinationCode(next.code);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !q.ok) return;
    setPhoneTouched(true);
    if (!contactPhone) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fraction, destination: destination.code, tons: Number(tons), name, phone: contactPhone, locale, expectedUnit: q.unit }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && typeof result.publicId === "string") {
        router.push(orderPath(locale, result.publicId));
        return;
      }
      if (result.error === "priceChanged" && result.catalog) {
        const next = result.catalog as Catalog;
        const nextFraction = findFraction(next, fraction) ?? next.fractions[0];
        const nextDestination = findDestination(next, destination.code) ?? next.destinations[0];
        if (!nextFraction || !nextDestination) {
          setError(copy.orderFailed);
          return;
        }
        setCatalog(next);
        setFraction(nextFraction.code);
        setDestinationCode(nextDestination.code);
        setError(copy.priceChanged);
        return;
      }
      const errors: Readonly<Partial<Record<string, string>>> = copy.errors;
      const validationError = result.error === "phone" && exportOrder ? copy.exportPhoneError : errors[result.error];
      setError(result.error === "quantity" ? quantityError : validationError ?? copy.orderFailed);
    } catch {
      setError(copy.orderFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="order-form">
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
        <div className="order-choice">
          <label className="font-semibold" htmlFor={fractionId}>{copy.fraction}</label>
          <StyledSelect
            id={fractionId}
            label={copy.fraction}
            wrapperClassName="order-select"
            value={fraction}
            onValueChange={setFraction}
            options={catalog.fractions.map((item) => ({ value: item.code, label: item.size }))}
          />
        </div>
        <div className="order-choice">
          <label className="font-semibold" htmlFor={destinationId}>{copy.destination}</label>
          <StyledSelect
            id={destinationId}
            label={copy.destination}
            wrapperClassName="order-select"
            value={destination.code}
            onValueChange={changeDestination}
            options={catalog.destinations.map((item) => ({ value: item.code, label: `${item.name} — ${item.terms}`, shortLabel: item.name }))}
          />
        </div>
        <label className="col-span-2 block min-w-0 sm:col-span-1">
          <span className="font-semibold">{copy.quantityInput}</span>
          <input className={field} type="number" inputMode="decimal" min={destination.minTons} step="0.01" value={tons} onChange={(e) => setTons(e.target.value)} required />
          <span className="mt-1 block text-sm text-seam">{copy.minimumTons(destination.minTons)}</span>
        </label>
        <label className="col-span-2 block min-w-0 sm:col-span-1">
          <span className="font-semibold">{copy.name}</span>
          <input className={field} type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
        </label>
        <label className="col-span-2 block min-w-0">
          <span className="font-semibold">{copy.phone}</span>
          <input
            className={field}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={40}
            placeholder="+996 555 123 456"
            value={phone}
            onChange={(event) => {
              const raw = event.target.value;
              const plus = raw.indexOf("+");
              // A digit typed before the full existing number belongs after it, not inside the country code.
              const input = plus > 0 && raw.slice(plus) === phone
                ? phone + raw.slice(0, plus)
                : raw;
              const next = orderPhoneInput(input);
              setPhone(next === "+996" && phone.length > next.length ? "" : next);
            }}
            onBlur={() => { if (phone) setPhoneTouched(true); }}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={phoneError || exportOrder ? "order-phone-hint" : undefined}
            required
          />
          {(phoneError || exportOrder) && (
            <span id="order-phone-hint" className={`mt-1 block text-sm ${phoneError ? "text-danger" : "text-seam"}`} aria-live="polite">
              {phoneError || copy.exportPhoneHint}
            </span>
          )}
        </label>
      </div>

      <div className="order-summary" aria-live="polite">
        <p>{copy.orderValue}</p>
        {q.ok ? (
          <>
            <p className="summary-price"><MoneyAmount amount={q.total} currency={q.currency} locale={locale} /></p>
            <p className="mt-2 text-sm">
              {`${Number(tons).toLocaleString(locale)} т × ${formatMoney(q.unit, q.currency, locale)} · ${destination.terms}`}
            </p>
          </>
        ) : (
          <p className="mt-2 font-semibold">{q.error === "quantity" ? quantityError : copy.errors[q.error]}</p>
        )}
        {error && <p role="alert" className="mt-4 font-semibold text-danger">{error}</p>}
        <button
          type="submit"
          disabled={busy || !q.ok}
          className="site-button site-button-primary mt-5 w-full disabled:opacity-50"
        >
          {busy ? copy.preparingOrder : copy.placeOrder}
        </button>
      </div>
    </form>
  );
}
