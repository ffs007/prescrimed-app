import { encode } from "https://deno.land/std@0.168.0/encoding/hex.ts";
import Stripe from "https://esm.sh/stripe@22.0.2";

const getEnv = (key: string): string => {
  const value = Deno.env.get(key);
  if (!value) throw new Error(`${key} is not configured`);
  return value;
};

export type StripeEnv = "sandbox" | "live";

/** Ambiente decidido SEMPRE no servidor. Em produção não existe STRIPE_ENVIRONMENT → "live". */
export function serverStripeEnv(): StripeEnv {
  return Deno.env.get("STRIPE_ENVIRONMENT") === "sandbox" ? "sandbox" : "live";
}

/** Só aceita URLs de retorno dentro dos domínios do app (APP_ORIGINS, separados por vírgula). */
export function assertAllowedReturnUrl(url: string | undefined): void {
  if (!url) return;
  const allowed = (Deno.env.get("APP_ORIGINS") ?? "https://prescrimed.app,https://www.prescrimed.app")
    .split(",").map((s) => s.trim()).filter(Boolean);
  let origin: string;
  try { origin = new URL(url).origin; } catch { throw new Error("Invalid returnUrl"); }
  if (!allowed.includes(origin)) throw new Error("Invalid returnUrl");
}

export function createStripeClient(env: StripeEnv): Stripe {
  const key = env === "sandbox" ? getEnv("STRIPE_TEST_SECRET_KEY") : getEnv("STRIPE_SECRET_KEY");
  return new Stripe(key, {
    apiVersion: "2026-03-25.dahlia",
    httpClient: Stripe.createFetchHttpClient(),
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyWebhook(
  req: Request,
  env: StripeEnv,
): Promise<{ id?: string; type: string; data: { object: any } }> {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  const secret = env === "sandbox"
    ? getEnv("STRIPE_TEST_WEBHOOK_SECRET")
    : getEnv("STRIPE_WEBHOOK_SECRET");

  if (!signature || !body) throw new Error("Missing signature or body");

  let timestamp: string | undefined;
  const v1Signatures: string[] = [];
  for (const part of signature.split(",")) {
    const [key, value] = part.split("=", 2);
    if (key === "t") timestamp = value;
    if (key === "v1") v1Signatures.push(value);
  }

  if (!timestamp || v1Signatures.length === 0) throw new Error("Invalid signature format");

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (age > 300) throw new Error("Webhook timestamp too old");

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const expected = new TextDecoder().decode(encode(new Uint8Array(signed)));

  if (!v1Signatures.some((s) => timingSafeEqual(s, expected))) throw new Error("Invalid webhook signature");

  return JSON.parse(body);
}
