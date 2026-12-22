"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function PaymentTestShortcut() {
  const router = useRouter();
  useEffect(() => {
    function openPaymentTests(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.metaKey || !event.ctrlKey || !event.altKey ||
          !event.shiftKey || event.code !== "KeyY") return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      router.push("/admin/payment-tests");
    }

    window.addEventListener("keydown", openPaymentTests);
    return () => window.removeEventListener("keydown", openPaymentTests);
  }, [router]);
  return null;
}
