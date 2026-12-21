"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { messages, type Locale } from "@/lib/i18n";

export default function PayPanel({ publicId, locale }: { publicId: string; locale: Locale }) {
  const router = useRouter();
  const copy = messages[locale];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicId, locale }),
      });
      const result = await response.json().catch(() => ({}));
      if (result.paid) {
        router.refresh();
      } else if (response.ok && typeof result.paymentUrl === "string") {
        window.location.assign(result.paymentUrl);
        return;
      } else if (result.error === "paymentsDisabled") {
        setError(copy.paymentDisabled);
      } else {
        setError(copy.paymentFailed);
      }
    } catch {
      setError(copy.paymentNetwork);
    }
    setBusy(false);
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => void pay()}
        disabled={busy}
        className="site-button site-button-primary w-full disabled:opacity-50 sm:w-auto"
      >
        {busy ? copy.paymentOpening : copy.pay}
      </button>
      <button
        type="button"
        onClick={() => router.refresh()}
        className="mt-3 block text-sm text-seam underline underline-offset-4 hover:text-coal"
      >
        {copy.paymentCheck}
      </button>
      {error && <p role="alert" className="mt-3 font-semibold text-danger">{error}</p>}
    </div>
  );
}
