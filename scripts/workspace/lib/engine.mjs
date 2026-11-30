/* Inventario do motor (PROTO_DB + HOSP_DB) e casamento de nomes de farmaco.
   Usado pelo importador do default-workspace. Nao escreve nada. */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const protoDir = resolve(raiz, "public/prototype");

const ARQUIVOS = [
  "proto-data.js", "proto-data-2.js", "proto-data-3.js", "proto-data-4.js", "proto-data-5.js",
  "legacy-data.js", "expansion-data.js", "hosp-data.js", "hosp-expansion.js",
  /* curated-data.js NAO entra: build.mjs nao o carrega, entao ids gerados
     (prefixo cur_ ou curh_) nao existiriam no build e viram V3. */
];

export function carregarMotor() {
  const ctx = { console: { log() {}, warn() {}, error() {} } };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ARQUIVOS) {
    try { vm.runInContext(readFileSync(resolve(protoDir, f), "utf8"), ctx, { filename: f }); } catch (e) {
      if (f !== "curated-data.js") throw new Error("falha ao carregar " + f + ": " + e.message);
    }
  }
  const D = ctx.PROTO_DB, H = ctx.HOSP_DB;
  return { D, H, idxAmb: indexar(D.drugs), idxHosp: indexar(H.drugs) };
}

const ROTAS = /\b(ev|iv|im|sc|vo|sl|inalatoria|inalatorio|topica|topico|retal|sublingual|nebulizacao|nebulizado|spray|injetavel|injecao|infusao|gotas|colirio|oftalmico|otologico|pomada|creme|gel|comprimido|capsula|xarope|suspensao|oral|nasal|fortificada|fortificado|parenteral|venoso|intravenoso|intramuscular|subcutaneo|autoinjetor|solucao|soro|medicinal|aquosa|profilaxia|via)\b/g;

export const norm = (s) =>
  (s || "").toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)/g, " ")
    .replace(/\b\d+([.,]\d+)?\s*(mg|mcg|g|ml|ui|%|mg\/ml|kcal|l\/min)\b/g, " ")
    .replace(/\b\d+([.,]\d+)?\b/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ").trim();

export const core = (s) => norm(s).replace(ROTAS, " ").replace(/\s+/g, " ").trim();

function indexar(drugs) {
  const m = new Map();
  for (const [id, d] of Object.entries(drugs || {})) {
    const c = core(d.n || id);
    if (c && !m.has(c)) m.set(c, { id, nome: d.n || id, bruto: d });
  }
  return m;
}

const SINONIMOS = {
  "penicilina benzatina": "benzilpenicilina benzatina",
  "penicilina g benzatina": "benzilpenicilina benzatina",
  "penicilina cristalina": "penicilina g cristalina",
  "penicilina g cristalinica aquosa": "penicilina g cristalina",
  "dipirona metamizol": "dipirona",
  "nitroglicerina sublingual": "dinitrato isossorbida",
  "polietilenoglicol 3350": "macrogol",
  "hioscina butilbrometo": "butilbrometo escopolamina",
  "escopolamina hioscina": "butilbrometo escopolamina",
  "butilbrometo de escopolamina hioscina": "butilbrometo escopolamina",
  "butil escopolamina hioscina": "butilbrometo escopolamina",
  "adrenalina epinefrina": "adrenalina",
  "epinefrina": "adrenalina",
  "sulfato ferroso": "ferro",
  "acido acetilsalicilico aas": "acido acetilsalicilico",
};

/* ---------- identidade de forma farmacêutica (auditoria 2026-11-30) ----------
   O truncamento por prefixo do antigo achar() trocava princípio associado
   (amoxicilina-clavulanato → amoxicilina) e forma farmacêutica (pomada → colírio,
   nebulização → spray nasal) em silêncio. Dentro de uma dimensão, valores
   diferentes = produto diferente. */
const FORMAS = [
  ["forma", "colirio",       /\bcol[íi]rio\b/i],
  ["forma", "pomada",        /\bpomada\b/i],
  ["forma", "creme",         /\bcreme\b/i],
  ["forma", "gel",           /\bgel\b/i],
  ["forma", "pasta_oral",    /pasta oral|orabase/i],
  ["forma", "intralesional", /intralesional/i],
  ["forma", "nebulizacao",   /nebuliz/i],
  ["forma", "inalatoria",    /via inalat|inalat[óo]ri/i],
  ["forma", "spray_nasal",   /spray nasal/i],
  ["forma", "sublingual",    /sublingual/i],
  ["disp",  "siu",           /intrauterin|\bsiu\b/i],
  ["rota",  "otologica",     /otol[óo]g|conduto auditivo/i],
  ["rota",  "oftalmica",     /\boft[áa]lm|\bocular\b/i],
  ["admin", "oral",          /via vo\b|via oral\b/i],
];
/* Pares entre dimensões diferentes que também são incompatíveis. */
const INCOMPAT_EXTRA = [
  ["admin:oral", "forma:sublingual"],
];
/* Casamentos reprovados na auditoria (chave da base → id): nunca casar, mesmo com
   a heurística passando. O agente cai no fluxo de "novo" e vai para a curadoria. */
const REPROVADOS = new Set([
  "triancinolona acetonida|triancinolona_oral",
]);

export const formasEm = (txt) => {
  const s = String(txt || "");
  const out = {};
  for (const [dim, rot, re] of FORMAS) if (re.test(s) && !(dim in out)) out[dim] = rot;
  return out;
};

export const formasDaDroga = (d) => {
  if (!d) return {};
  const aps = (Array.isArray(d.a) ? d.a : []).map((a) => (typeof a === "string" ? a : (a && a.ap) || ""));
  return formasEm([d.n, ...aps].join(" · "));
};

/* Conflito de identidade entre o texto declarado (agente/item) e a droga-base.
   Retorna o motivo como string, ou null quando compatível. */
export function conflitoForma(agenteTxt, bruto) {
  const fa = formasEm(agenteTxt), fb = formasDaDroga(bruto);
  if (fa.disp && fa.disp !== fb.disp) return `dispositivo "${fa.disp}" não confere com a apresentação da base`;
  if (fa.forma === "intralesional" && !fb.forma) return "uso intralesional sem apresentação intralesional na base";
  for (const dim of Object.keys(fa)) if (fb[dim] && fb[dim] !== fa[dim]) return `item declara "${fa[dim]}", base é "${fb[dim]}"`;
  for (const [x, y] of INCOMPAT_EXTRA) {
    const [dx, vx] = x.split(":"), [dy, vy] = y.split(":");
    if (fa[dx] === vx && fb[dy] === vy) return `item declara ${vx}, base é ${vy}`;
    if (fa[dy] === vy && fb[dx] === vx) return `item declara ${vy}, base é ${vx}`;
  }
  return null;
}

/* Palavras de ligação e contexto de uso que não identificam o princípio ativo. */
const RUIDO = new Set(["com", "para", "de", "da", "do", "das", "dos", "sem", "espacador"]);
const tokensId = (c) => c.split(" ").filter((t) => t.length >= 4 && !RUIDO.has(t));

function achar(idx, agente) {
  const c = core(agente);
  if (!c) return null;
  const viaSin = SINONIMOS[c];
  if (viaSin && idx.has(viaSin)) return idx.get(viaSin);
  /* 1) nome normalizado exato — pode descartar só palavras de RUÍDO à direita
        ("salbutamol com espaçador" → "salbutamol"); nunca palavras de identidade,
        que era o que o antigo truncamento fazia ("amoxicilina-clavulanato" →
        "amoxicilina"). */
  const toksC = c.split(" ");
  while (toksC.length > 1 && RUIDO.has(toksC[toksC.length - 1])) toksC.pop();
  for (const chave of new Set([c, toksC.join(" ")])) {
    if (!chave || !idx.has(chave)) continue;
    const v = idx.get(chave);
    if (REPROVADOS.has(chave + "|" + v.id) || conflitoForma(agente, v.bruto)) return null;
    return v;
  }
  /* 2) contenção completa: TODAS as palavras significativas do agente presentes
        na base — a primeira candidata na ordem do cadastro que passe nos bloqueios. */
  const toks = tokensId(c);
  if (!toks.length) return null;
  for (const [k2, v] of idx) {
    if (!toks.every((t) => k2.includes(t))) continue;
    if (REPROVADOS.has(k2 + "|" + v.id)) continue;
    if (conflitoForma(agente, v.bruto)) continue;
    return v;
  }
  /* Sem match seguro: null → o import cria item "novo" para revisão da curadoria. */
  return null;
}

export function resolverAmbulatorial(motor, agente) {
  const hit = achar(motor.idxAmb, agente);
  if (!hit || /^cur_|^curh_/.test(hit.id)) return null;
  return { id: hit.id, nome: hit.nome, origem: "amb" };
}

export function resolverHospitalar(motor, agente) {
  const hit = achar(motor.idxHosp, agente);
  if (!hit || /^cur_|^curh_/.test(hit.id)) return null;
  return { id: hit.id, nome: hit.nome, origem: "hosp" };
}

const VIA_HOSP = /\b(iv|ev|intravenos\w*|infus\w*|bomba|central|intraossea)\b/i;
export function viaHospitalar(via) {
  return VIA_HOSP.test(String(via || ""));
}
