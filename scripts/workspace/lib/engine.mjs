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
    if (!c) continue;
    /* várias apresentações colidem na MESMA chave normalizada ("Ciprofloxacino
       comprimido" e "Ciprofloxacino (colírio)" → "ciprofloxacino"): guarda TODAS
       e deixa o match escolher a de forma compatível — nunca a 1ª no silêncio. */
    if (!m.has(c)) m.set(c, []);
    m.get(c).push({ id, nome: d.n || id, bruto: d });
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
  /* gotas/jato por último (spray_nasal vence quando há "spray nasal") e com
     guarda anti-dosagem: "instilar 2 gotas" / "2 jatos" contam dose, não forma. */
  /* "gotas" só no PLURAL: a forma é sempre "gotas" (nome de produto) ou precedida
     de número; a DOENÇA "gota" ("evidência boa na gota") não é apresentação. */
  ["forma", "gotas",         /\b(?<!\/)(?<![\d.,]\s)gotas\b/i],
  /* "spray" só é jato quando NÃO é "spray nasal"; "por jato(s)" e "mcg/jato"
     são contagem de dose, não forma — igual aos dígitos ("2 jatos"). */
  ["forma", "jato",          /\b(?<!\/)(?<![\d.,]\s)(?:spray(?!\s*nasal)|aeross?ol|(?<!por\s)jatos?)\b/i],
  /* uso retal é administração distinta de comprimido (diazepam retal ≠ comp.) */
  ["forma", "retal",         /\bretal\b/i],
  /* oral sólido DECLARA forma: sem isto, um comprimido da base "aceita" posologia
     de colírio/pomada em silêncio (V11 do build pegava — tarde demais) */
  ["forma", "oral_solido",   /\b(comprimidos?|c[áa]psulas?|dr[aá]geas?|pastilhas?)\b/i],
  ["disp",  "siu",           /intrauterin|\bsiu\b/i],
  ["rota",  "otologica",     /otol[óo]g|conduto auditivo/i],
  ["rota",  "oftalmica",     /\boft[áa]lm|\bocular\b/i],
  ["admin", "oral",          /via vo\b|via oral\b/i],
];
/* Pares entre dimensões diferentes que também são incompatíveis. */
const INCOMPAT_EXTRA = [
  ["admin:oral", "forma:sublingual"],
];
/* Valores de "forma" que são a MESMA apresentação na prática brasileira, não
   produtos diferentes (Fatia 3): a solução para nebulização é dispensada em
   frasco-gota (ipratrópio, salbutamol); "via inalatória" genérica aceita tanto
   aerossol (jato) quanto nebulização. spray_nasal, colirio e pomada permanecem
   ESTRITOS — trocar frasco nasal por nebulização continua sendo produto errado. */
const EQUIV_FORMA = new Set([
  "gotas|nebulizacao",
  "inalatoria|nebulizacao",
  "inalatoria|jato",
]);
/* Casamentos reprovados na auditoria (chave da base → id): nunca casar, mesmo com
   a heurística passando. O agente cai no fluxo de "novo" e vai para a curadoria. */
const REPROVADOS = new Set([
  "triancinolona acetonida|triancinolona_oral",
]);

/* Um texto pode declarar MAIS DE UMA forma na mesma dimensão ("4-8 jatos…
   ou nebulização"): formasEm devolve um CONJUNTO por dimensão e o conflito só
   existe quando nenhuma forma declarada é compatível com a base. */
export const formasEm = (txt) => {
  const s = String(txt || "");
  const out = {};
  for (const [dim, rot, re] of FORMAS) if (re.test(s)) (out[dim] ||= new Set()).add(rot);
  return out;
};

/* Assinatura de forma para dedup intra-classe (import.jaNaClasse e finish.
   dedupClasse): gotas e nebulização são o MESMO produto (frasco-gota diluído)
   e colapsam; spray/jato, colírio, pomada etc. ficam distintos — dois itens
   só são "a mesma droga" quando molécula E assinatura de forma coincidem. */
const CANON_FORMA = { gotas: "gotas/neb", nebulizacao: "gotas/neb" };
export const assinaturaForma = (txt) => {
  const f = formasEm(txt);
  const chaves = Object.keys(f).sort()
    .map((k) => k + ":" + [...f[k]].map((v) => CANON_FORMA[v] || v).sort().join("+"));
  return chaves.length ? chaves.join(",") : "-";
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
  const set = (x) => (x instanceof Set ? x : (x ? new Set([x]) : new Set()));
  const compat = (a, b) => a === b || EQUIV_FORMA.has(a + "|" + b) || EQUIV_FORMA.has(b + "|" + a);
  const algumCompat = (aSet, bSet) => [...aSet].some((v) => [...set(bSet)].some((w) => compat(v, w)));
  /* dispositivo é ASSIMÉTRICO: o item exige o dispositivo declarado — base sem
     dispositivo (fb.disp vazio) é conflito, nunca silêncio. */
  if (fa.disp && !algumCompat(fa.disp, fb.disp)) return `dispositivo "${[...fa.disp].join("/")}" não confere com a apresentação da base`;
  if (fa.forma?.has("intralesional") && !fb.forma) return "uso intralesional sem apresentação intralesional na base";
  for (const dim of Object.keys(fa)) {
    if (!fb[dim]) continue;
    if (!algumCompat(fa[dim], fb[dim])) return `item declara "${[...fa[dim]].join("/")}", base é "${[...set(fb[dim])].join("/")}"`;
  }
  for (const [x, y] of INCOMPAT_EXTRA) {
    const [dx, vx] = x.split(":"), [dy, vy] = y.split(":");
    if (fa[dx]?.has(vx) && set(fb[dy]).has(vy)) return `item declara ${vx}, base é ${vy}`;
    if (fa[dy]?.has(vy) && set(fb[dx]).has(vx)) return `item declara ${vy}, base é ${vx}`;
  }
  return null;
}

/* ---------- via dupla "VO ou IV" (Fatia 3) ----------
   A via que cruza oral ↔ IV/EV/intraóssea representa DOIS contextos de uso
   (receita de alta e prescrição hospitalar); o importador gera um item em cada
   camada. Vias que não cruzam camadas ficam de fora: "VO ou sonda"/"VO ou
   enteral" são ambas orais; "IV ou IM"/"SC ou IV" são ambas hospitalares. */
const VIA_DUPLA_ORAL = /\b(vo|oral|sublingual|enteral|nasogastri\w*|nasoenteral|sng)\b/i;
const VIA_DUPLA_HOSP = /\b(iv|ev|intravenos\w*|intra[oó]sse[ao]|\bio\b)\b/i;
export function separarViaDupla(via) {
  const v = String(via || "");
  if (!VIA_DUPLA_ORAL.test(v) || !VIA_DUPLA_HOSP.test(v)) return null;
  return { oral: "VO", hosp: "IV", original: v };
}

/* ---------- identidade de molécula agente × base (Fatia 3) ----------
   O item importado carrega origemAgente (nome original na fonte). Todas as
   palavras significativas do agente precisam existir na identidade da base —
   mata "amoxicilina-clavulanato → amoxicilina" também no gate de build.
   Mapeamentos da tabela SINONIMOS são curados à mão: passam por confiança.
   Sais e contraíons que não mudam a molécula (cloridrato, sódica, maleato…)
   são ignorados — só o esqueleto identifica. */
const SAL = new Set([
  "sodica", "sodico", "potassica", "potassico", "potassio", "cloridrato", "hcl",
  "maleato", "succinato", "hemissuccinato", "bitartato", "mesilato", "besilato",
  "fumarato", "acetato", "estearato", "xinafoato", "dihidratada", "anidra",
  "sulfato", "brometo", "trometamol", "fosfato", "dissodico",
]);
export function identidadeOk(agenteTxt, bruto) {
  if (!bruto) return null;
  const c = core(agenteTxt);
  if (!c) return null;
  if (SINONIMOS[c]) return null; // mapeamento curado na tabela: identidade garantida
  const toksC = c.split(" ");
  while (toksC.length > 1 && RUIDO.has(toksC[toksC.length - 1])) toksC.pop();
  const toks = toksC.filter((t) => t.length >= 4 && !RUIDO.has(t) && !SAL.has(t));
  if (!toks.length) return null;
  const aps = (Array.isArray(bruto.a) ? bruto.a : []).map((a) => (typeof a === "string" ? a : (a && a.ap) || ""));
  const alvo = core([bruto.n, ...aps].filter(Boolean).join(" · "));
  const faltando = toks.filter((t) => !alvo.includes(t));
  return faltando.length ? `agente declara "${faltando.join(" ")}" ausente da identidade da base "${bruto.n}"` : null;
}

/* Palavras de ligação e contexto de uso que não identificam o princípio ativo. */
const RUIDO = new Set(["com", "para", "de", "da", "do", "das", "dos", "sem", "espacador"]);
const tokensId = (c) => c.split(" ").filter((t) => t.length >= 4 && !RUIDO.has(t));
/* Palavras de FORMA/apresentação e de SAL/contra-íon — não são princípio ativo.
   Servem para julgar se a base candidata é uma ASSOCIAÇÃO mais rica que o agente
   (budesonida ≠ budesonida-formoterol; diclofenaco ≠ carisoprodol+paracetamol+…)
   ou apenas a mesma molécula em outra apresentação ("salbutamol gotas"). */
const NAO_DROGA = new Set([
  "colirio", "colirios", "pomada", "pomadas", "creme", "cremes", "gel", "gels",
  "pasta", "orabase", "intralesional", "nebulizacao", "nebulizado", "nebulizar",
  "inalatoria", "inalatorio", "spray", "sublingual", "gota", "gotas", "jato", "jatos",
  "nasal", "aerossol", "aerosol", "fortificada", "fortificado", "otologica", "otologico",
  "oftalmica", "oftalmico", "ocular", "comprimido", "comprimidos", "capsula", "capsulas",
  "dragea", "drageas", "pastilha", "pastilhas", "suspensao", "solucao", "xarope",
  "injetavel", "injetaveis", "ampola", "ampolas", "frasco", "frascos", "bisnaga",
  "bisnagas", "seringa", "seringas", "infusao", "oral", "sodica", "sodico",
  "potassica", "potassico", "potassio", "cloridrato", "maleato", "succinato",
  "hemissuccinato", "bitartato", "mesilato", "besilato", "fumarato", "acetato",
  "estearato", "xinafoato", "dihidratada", "anidra", "sulfato", "brometo",
  "trometamol", "fosfato", "dissodico",
]);
const tokensDroga = (k) => k.split(" ").filter((t) => t.length >= 4 && !RUIDO.has(t) && !NAO_DROGA.has(t));

/* Primeira candidata da chave que passa nos bloqueios (reprovados + forma). */
function primeiroOk(cands, agente, chave) {
  for (const v of cands || []) {
    if (REPROVADOS.has(chave + "|" + v.id)) continue;
    if (conflitoForma(agente, v.bruto)) continue;
    return v;
  }
  return null;
}

function achar(idx, agente) {
  const c = core(agente);
  if (!c) return null;
  const viaSin = SINONIMOS[c];
  if (viaSin && idx.has(viaSin)) { const ok = primeiroOk(idx.get(viaSin), agente, viaSin); if (ok) return ok; }
  /* 1) nome normalizado exato — pode descartar só palavras de RUÍDO à direita
        ("salbutamol com espaçador" → "salbutamol"); nunca palavras de identidade,
        que era o que o antigo truncamento fazia ("amoxicilina-clavulanato" →
        "amoxicilina"). Quando a chave tem várias apresentações (comprimido ×
        colírio), escolhe a primeira de FORMA compatível e só segue para a
        contenção quando TODAS as exatas conflitarem. */
  const toksC = c.split(" ");
  while (toksC.length > 1 && RUIDO.has(toksC[toksC.length - 1])) toksC.pop();
  for (const chave of new Set([c, toksC.join(" ")])) {
    if (!chave || !idx.has(chave)) continue;
    const ok = primeiroOk(idx.get(chave), agente, chave);
    if (ok) return ok;
  }
  /* 2) contenção completa: TODAS as palavras significativas do agente presentes
        na base, e a base não pode carregar PRINCÍPIOS que o agente não menciona
        (palavras de forma/sal não contam) — a primeira na ordem do cadastro. */
  const toks = tokensId(c);
  if (!toks.length) return null;
  for (const [k2, cands] of idx) {
    if (!toks.every((t) => k2.includes(t))) continue;
    if (!tokensDroga(k2).every((dt) => toks.includes(dt))) continue;
    const ok = primeiroOk(cands, agente, k2);
    if (ok) return ok;
  }
  /* Sem match seguro: null → o import cria item "novo" para revisão da curadoria. */
  return null;
}

export function resolverAmbulatorial(motor, agente) {
  const hit = achar(motor.idxAmb, agente);
  if (!hit || /^cur_|^curh_/.test(hit.id)) return null;
  return { id: hit.id, nome: hit.nome, origem: "amb", bruto: hit.bruto };
}

export function resolverHospitalar(motor, agente) {
  const hit = achar(motor.idxHosp, agente);
  if (!hit || /^cur_|^curh_/.test(hit.id)) return null;
  return { id: hit.id, nome: hit.nome, origem: "hosp", bruto: hit.bruto };
}

const VIA_HOSP = /\b(iv|ev|intravenos\w*|infus\w*|bomba|central|intraossea)\b/i;
export function viaHospitalar(via) {
  return VIA_HOSP.test(String(via || ""));
}

/* A variante HOSPITALAR de uma via dupla precisa de apresentação injetável na
   base — cápsula/comprimido do cadastro hosp não pode receber posologia
   "Via IV" (Viria V11 no build e trocaria o produto em silêncio no runtime).
   Sem ap injectável declarada: null → item "novo" para a curadoria. */
export function viaHospOk(bruto) {
  if (!bruto) return false;
  const aps = (Array.isArray(bruto.a) ? bruto.a : []).map((a) => (typeof a === "string" ? a : (a && a.ap) || ""));
  return /\b(ampolas?|injet[áa]ve(l|is)|frasco-ampola|seringas?|infus\w*|dilui\w*|p[oó]s para|ev|iv|intravenos\w*)\b/i
    .test([bruto.n, ...aps].join(" · "));
}
