import { consumirIA } from "../_shared/quota.ts";
// Assistente PrescriMed. Apenas apoio; decisão é do médico.
// Provedor: OpenRouter (pago). Segredos: OPENROUTER_API_KEY, OPENROUTER_MODEL; opcional OPENROUTER_ZDR=false.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (s: number, d: unknown) =>
  new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const MAX_MESSAGES = 40;
const MAX_CHARS = 24_000;
const MAX_IMAGES = 3;
const MAX_IMAGE_CHARS = 6_000_000;

type Msg = { role: string; content: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: u } = await sb.auth.getUser(auth.replace("Bearer ", ""));
    if (!u?.user) return out(401, { error: "não autenticado" });

    const body = await req.json();
    const isJson = body.mode === "json";
    const images: string[] = (body.images ?? []).slice(0, MAX_IMAGES).map(String);
    const messages: Msg[] = (body.messages ?? []).slice(-MAX_MESSAGES);
    const prompt = String(body.prompt ?? "");
    const total = prompt.length + messages.reduce((n, m) => n + String(m.content ?? "").length, 0);
    if (total > MAX_CHARS || images.some((i) => i.length > MAX_IMAGE_CHARS)) return out(413, { error: "Conteúdo grande demais." });

    const q = await consumirIA(req, "psx-assist");
    if (!q.ok) return out(q.status, { error: q.error });

    const key = Deno.env.get("OPENROUTER_API_KEY");
    const model = Deno.env.get("OPENROUTER_MODEL");
    if (!key || !model) return out(500, { error: "ia-nao-configurada" });

    let msgs: Array<Record<string, unknown>>;
    if (isJson) {
      const content: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
      for (const img of images) content.push({ type: "image_url", image_url: { url: img } });
      msgs = [
        { role: "system", content: "Responda somente com um objeto JSON válido, sem texto fora dele." },
        { role: "user", content: images.length ? content : prompt },
      ];
    } else {
      msgs = messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content ?? "") }));
    }

    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": "https://prescrimed.app", "X-Title": "PrescriMed" },
      body: JSON.stringify({
        model,
        messages: msgs,
        // Dado de saúde: sem coleta nem treino pelo provedor; ZDR por padrão.
        provider: { data_collection: "deny", ...(Deno.env.get("OPENROUTER_ZDR") === "false" ? {} : { zdr: true }) },
      }),
    });
    if (r.status === 429) return out(429, { error: "Muitas solicitações; tente em instantes." });
    if (r.status === 402) return out(402, { error: "Créditos de IA esgotados." });
    if (!r.ok) {
      console.error("psx-assist openrouter", r.status, (await r.text()).slice(0, 300));
      return out(502, { error: "Falha na IA" });
    }
    const j = await r.json();
    const text: string = j?.choices?.[0]?.message?.content ?? "";
    if (isJson) {
      const m = text.match(/\{[\s\S]*\}/);
      try { return out(200, { json: JSON.parse(m ? m[0] : text) }); } catch { return out(502, { error: "Resposta inválida" }); }
    }
    return out(200, { text });
  } catch (e) {
    console.error("psx-assist", e);
    return out(500, { error: "Falha na IA" });
  }
});
