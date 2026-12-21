import { openCheckout } from "@/lib/payments/checkout";

export async function POST(request: Request) {
  return openCheckout(request, "finik");
}
