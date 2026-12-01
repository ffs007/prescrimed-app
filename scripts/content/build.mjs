// Gerador + validador do conteúdo clínico curado.
// Lê content/condicoes/*.json (status:"aprovado" OU --rascunho) e emite
// public/prototype/curated-data.js (substitui protocolos/mapa hospitalar no runtime).
// Regras do gate: ver content/MODELO.md. Uso:
//   node scripts/content/build.mjs            → só aprovados
//   node scripts/content/build.mjs --rascunho → inclui rascunhos (com aviso no console)
//   node scripts/content/build.mjs --cond DIR --check → valida pasta alternativa
//     (fixture/dry-run; exige --check: pasta alternativa NUNCA grava curated-data.js)
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { conflitoForma, identidadeOk, core } from "../workspace/lib/engine.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const includeDrafts = process.argv.includes("--rascunho");
// --check: valida sem gravar nada · --revisao: grava só reports/curadoria/REVISAO-GATE.{json,csv}
const checkOnly = process.argv.includes("--check");
const reviewMode = process.argv.includes("--revisao");
const valorFlag = (f) => { const i = process.argv.indexOf(f); return i >= 0 ? process.argv[i + 1] : null; };
const condOverride = valorFlag("--cond");
if (condOverride && !checkOnly) {
  console.error("--cond exige --check: pasta alternativa (fixture/dry-run) nunca grava curated-data.js.");
  process.exit(2);
}
const condDir = condOverride ? resolve(root, condOverride) : resolve(root, "content/condicoes");

/* ---- V11: via/forma da apresentação × via implícita na posologia ---- */
const VIA_AP = [
  ["oftalmica", /col[íi]rio|oft[áa]lm/i],
  ["otica", /otol[óo]g|[óo]tic/i],
  ["nasal", /nasal/i],
  ["inalatoria", /aeross|inala|nebuliz|p[óo] (para )?inal/i],
  ["vaginal", /vaginal|[óo]vulo/i],
  ["retal", /suposit[óo]rio|retal|enema/i],
  ["topica", /\bcreme\b|pomada|\bgel\b|lo[çc][ãa]o|xampu|shampoo|t[óo]pic|esmalte|cut[âa]ne/i],
  ["injetavel", /ampola|injet[áa]vel|frasco-ampola|seringa/i],
  ["oral", /comprimido|\bcomp\b|c[áa]psula|dr[áa]gea|xarope|suspens[ãa]o oral|solu[çc][ãa]o oral|sach[êe]|granulado|pastilha|comp\.? (rev|lp|mastig|efervesc)|\bcp\b|\bcps\b/i],
];
const VIA_POS = [
  ["oftalmica", /\bolho|ocular|oft[áa]lm|conjuntiv|col[íi]rio/i],
  ["otica", /ouvido|conduto auditivo|otol[óo]g/i],
  ["nasal", /narina|nasal/i],
  ["inalatoria", /\binal|nebuliz|\bpuff|jato[s]? (por|a cada)/i],
  ["vaginal", /vaginal|vagina/i],
  ["retal", /\bretal|via retal/i],
  ["topica", /aplicar|camada fina|t[óo]pic|na les[ãa]o|[áa]rea afetada|sobre a pele|massagear|canal anal|perianal|\bpomada|\bcreme/i],
  ["injetavel", /\bIM\b|\bEV\b|\bIV\b|\bSC\b|intramusc|endoven|intraven|subcut/i],
  ["oral", /\bVO\b|via oral|\btomar\b|ingerir|mastigar|engolir|degluti|\bcomprimido|\bc[áa]psula/i],
];
const COMPAT = { retal: ["topica"], topica: ["retal"], nasal: ["inalatoria"], inalatoria: ["nasal"], injetavel: ["inalatoria", "topica"] };
/* usos fora da forma farmacêutica consagrados na prática (comprimido/cápsula por via vaginal, retal ou sublingual) */
const USO_ALTERNATIVO = [/misoprostol/i, /progesterona/i];
const viasDe = (tab, txt) => tab.filter(([, re]) => re.test(txt || "")).map(([v]) => v);
/* "depois via oral", "transição para via oral" descrevem o passo seguinte, não esta posologia */
const semTransicao = (t) => String(t || "").replace(/(depois|ap[óo]s|seguido de|transi[çc][ãa]o para|manuten[çc][ãa]o( por)?|passar para|trocar para)[^;.]*?(via oral|\bVO\b)/gi, "");
function conflitoVia(ap, pos, nome) {
  const va = viasDe(VIA_AP, ap.replace(/uso oral/i, "solução oral"));
  const vp = viasDe(VIA_POS, semTransicao(pos));
  if (!va.length || !vp.length) return null;
  if (va.some(a => vp.includes(a) || vp.some(v => (COMPAT[a] || []).includes(v)))) return null;
  if (USO_ALTERNATIVO.some(re => re.test(nome || "")) && va.includes("oral") && vp.every(v => ["vaginal", "retal"].includes(v))) return null;
  return { va: va.join("/"), vp: vp.join("/") };
}

/* ---- V13: controlados (Portaria SVS/MS 344/98) — só listas consolidadas.
   notif = exige Notificação de Receita (motor bloqueia impressão e orienta talonário).
   ctrl  = Receita de Controle Especial em 2 vias. Tudo marcado aqui entra na revisão clínica. */
const CONTROLADOS = [
  { re: /morfina|oxicodona|metadona|fentanil|petidina|meperidina|hidromorfona/i, notif: "A1" },
  { re: /diazepam|clonazepam|lorazepam|midazolam|alprazolam|bromazepam|clobazam|nitrazepam|zolpidem/i, notif: "B1" },
  { re: /isotretino[íi]na|acitretina/i, notif: "C2 (retinoide)" },
  { re: /misoprostol/i, ctrl: true, aviso: "C1 — uso restrito a estabelecimento hospitalar" },
  { re: /amitriptilina|nortriptilina|imipramina|clomipramina|fluoxetina|sertralina|escitalopram|citalopram|paroxetina|venlafaxina|desvenlafaxina|duloxetina|bupropiona|mirtazapina|trazodona|risperidona|quetiapina|olanzapina|aripiprazol|haloperidol|clorpromazina|levomepromazina|carbamazepina|oxcarbazepina|valpro|lamotrigina|topiramato|gabapentina|pregabalina|biperideno|carbonato de l[íi]tio/i, ctrl: true },
];
function aplicarControle(d, c) {
  const m = CONTROLADOS.find(x => x.re.test(d.n || ""));
  if (!m) return;
  if (m.notif && !d.notif) { d.notif = m.notif; warn(c, `V13: "${d.n}" marcado Notificação ${m.notif} (revisar)`); }
  if (m.notif && d.notif === true) { d.notif = m.notif; warn(c, `V13: "${d.n}" notif:true → ${m.notif}`); }
  if (m.ctrl && !d.ctrl && !d.notif) { d.ctrl = true; warn(c, `V13: "${d.n}" marcado controle especial${m.aviso ? " — " + m.aviso : ""} (revisar)`); }
}

/* ---- carrega dados base (mesma ordem do index.html, só dados) ---- */
const protoDir = resolve(root, "public/prototype");
const ctx = { console: { log() {}, warn() {}, error() {} } };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ["proto-data.js","proto-data-2.js","proto-data-3.js","proto-data-4.js","proto-data-5.js","legacy-data.js","expansion-data.js","hosp-data.js","hosp-expansion.js","lovable-rxtaxonomy.js"]) {
  vm.runInContext(readFileSync(resolve(protoDir, f), "utf8"), ctx, { filename: f });
}
const D = ctx.PROTO_DB, H = ctx.HOSP_DB;

/* ---- catálogo compartilhado (para V5: base usado por >1 condição curada) ---- */
const BASE_USE = {};
const BANNED = ["carisoprodol"];
const BANNED_RE = BANNED.map(b => new RegExp(b, "i"));

const errors = [], warns = [];
const err = (c, m) => errors.push(`[${c}] ${m}`);
const warn = (c, m) => warns.push(`[${c}] ${m}`);

/* ---- lê condições ---- */
const files = readdirSync(condDir).filter(f => f.endsWith(".json"));
const conds = files.map(f => JSON.parse(readFileSync(resolve(condDir, f), "utf8")));

const out = { protos: [], classes: [], drugs: [], hospClasses: [], hospDrugs: [], hospMap: {} };
const digest = [];
const IDS_VISTOS = new Map(); // V10: um id de protocolo = um único arquivo-fonte
/* soma/dedup no emitter: drogas idênticas entre condições compartilham 1 id.
   Fatia 9: `linha` (hierarquia curada) entra na key — a mesma molécula pode ser
   1ª linha numa condição e alternativa em outra (~72 casos reais); o objeto
   compartilhado não pode carregar a linha de quem apareceu primeiro. */
const SHARED = new Map();
const sharedId = (kind, d) => {
  const key = kind + "|" + JSON.stringify([d.n, d.a, d.ap || "", d.nota || "", d.via || "", d.dose || "", d.linha ?? ""]);
  if (SHARED.has(key)) return SHARED.get(key);
  SHARED.set(key, d.id);
  return null;
};
/* V12: o mesmo id emitido 2× com conteúdo diferente sobrescreve em silêncio no runtime
   (DB.drugs[id] = d). Mantém o 1º; o seguinte ganha sufixo da classe. */
const EMITIDOS = new Map();
const REVISAO = [];
function idUnico(c, d, sufixo) {
  const corpo = JSON.stringify({ ...d, id: undefined });
  const prev = EMITIDOS.get(d.id);
  if (prev !== undefined && prev !== corpo) {
    const novo = `${d.id}__${sufixo}`;
    warn(c, `V12: id "${d.id}" repetido com conteúdo diferente → "${novo}"`);
    REVISAO.push({ cond: c, regra: "V12", id: novo, droga: d.n, detalhe: `mesma molécula em outra classe (antes sobrescrevia ${d.id})` });
    d.id = novo;
  }
  EMITIDOS.set(d.id, corpo);
}
function checarVia(c, d, aps) {
  for (const a of aps) {
    const ap = typeof a === "string" ? d.ap : a.ap;
    for (const p of (typeof a === "string" ? [a] : (a.pos || []).map(x => x.t))) {
      const k = conflitoVia(`${ap || ""} ${typeof a === "string" ? d.via || "" : a.via || ""}`, p, d.n);
      if (k) {
        err(c, `V11: "${d.n} ${ap || ""}" (via ${k.va}) com posologia de via ${k.vp}: "${String(p).slice(0, 70)}"`);
        REVISAO.push({ cond: c, regra: "V11", id: d.id, droga: `${d.n} ${ap || ""}`.trim(), detalhe: `apresentação ${k.va} × posologia ${k.vp}: ${p}` });
      }
    }
  }
}

/* ---- V14: identidade fármaco × forma farmacêutica (auditoria 2026-11-30) ----
   O que o item PRESCRIBE (pos + dose.texto) declara forma/rota (pomada, colírio,
   nebulização, inalatória, intralesional, dispositivo intrauterino, via oral…).
   A droga-base referenciada precisa declarar compatível: troca silenciosa de
   forma/princípio é erro bloqueante. motivo/nota ficam FORA: são comentário, e
   menções comparativas legítimas ("o DIU de cobre é mais eficaz", "quando a
   pomada não está disponível") não são prescrição. */
function textoItem(it) {
  return semTransicao([it.pos, it.dose && it.dose.texto].filter(Boolean).join(" · "));
}
function v14(cond, it, droga, kind, ref) {
  if (!droga) return;
  const txt = textoItem(it);
  const confl = conflitoForma(txt, droga);
  if (confl) {
    err(cond, `V14: ${kind} "${ref}" → droga_base "${droga.n}": ${confl} | posologia do item: "${txt.slice(0, 90)}"`);
    REVISAO.push({ cond, regra: "V14", id: ref, droga: droga.n, detalhe: confl });
  }
  /* Fatia 3: identidade de molécula via proveniência (origemAgente gravado pelo
     import). Todas as palavras significativas do agente-fonte precisam existir
     na identidade da base — mata "amoxicilina-clavulanato → amoxicilina" no gate. */
  if (it.origemAgente) {
    const idf = identidadeOk(it.origemAgente, droga);
    if (idf) {
      err(cond, `V14: ${kind} "${ref}" → droga_base "${droga.n}": ${idf} | origemAgente: "${it.origemAgente}"`);
      REVISAO.push({ cond, regra: "V14", id: ref, droga: droga.n, detalhe: "identidade: " + idf });
    }
  }
}

for (const c of conds) {
  const id = c.id;
  if (IDS_VISTOS.has(id)) err(id, `V10: id de protocolo duplicado (já declarado em ${IDS_VISTOS.get(id)}) — uma condição = um arquivo`);
  IDS_VISTOS.set(id, "content/condicoes");
  if (c.status !== "aprovado" && !includeDrafts) { warn(id, `status "${c.status}" — fora do build (use --rascunho para incluir)`); continue; }
  if (c.status !== "aprovado") warn(id, "incluído como RASCUNHO (pendente de assinatura)");

  /* V7 red flags */
  if (c.cat === "Emergência" && (!c.redFlags || c.redFlags.length < 3)) err(id, "V7: Emergência precisa de ≥3 red flags");
  /* V6 orientações */
  const hasOrient = (c.ambulatorial?.classes || []).some(k => /orient/i.test(k.nome));
  if (!hasOrient) warn(id, "V6: sem classe de Orientações");
  /* V8 pediatria — adulto_only: a condição declara explicitamente protocolo exclusivo de adulto */
  const anyPed = c.adulto_only || JSON.stringify(c).match(/"ped"/);
  if (!anyPed) warn(id, "V8: nenhum item com pediatria");

  const clsKeys = [], hospKeys = [];
  /* V15: proveniência por camada (Fatia 3) — { c: core do agente, dual: viaDupla } */
  const ambOrigem = [], hospOrigem = [];

  /* ---- ambulatorial ---- */
  for (const [i, k] of (c.ambulatorial?.classes || []).entries()) {
    const key = `cur_${id}__c${i + 1}`;
    const isOrient = /orient/i.test(k.nome);
    const drugs = [], seen = new Set();
    const ordered = [...(k.itens || [])].sort((a, b) => (a.linha || 9) - (b.linha || 9));
    const firstLine = ordered.some(x => (x.linha || 9) === 1);
    if (!firstLine && !k.semPreset) err(id, `V1: classe "${k.nome}" sem item linha:1`);

    for (const it of ordered) {
      if (it.novo || it.base) ambOrigem.push({ c: core(it.origemAgente || (it.novo && it.novo.n) || (D.drugs[it.base] || {}).n || ""), dual: !!it.viaDupla });
      let drug = null;
      if (it.novo) {                       // item novo declarado inline
        drug = { id: `cur_${id}__${it.novo.id}`, n: it.novo.n, a: [{ ap: it.novo.ap || "", q: it.novo.q || "", pos: [{ t: it.novo.pos }] }], nota: [it.motivo, it.novo.nota, it.ped ? `Pediatria: ${it.ped}` : ""].filter(Boolean).join(" · "), origem: "curado" };
        if (it.dose || it.novo.dose) drug.dose = it.dose || it.novo.dose;
        if (it.linha) drug.linha = it.linha; // Fatia 9: hierarquia curada vira selo na UI
        /* V13: marcação regulatória explícita (lote assinado) — o gate segue avisando controlado SEM marca */
        if (it.novo.notif != null) drug.notif = it.novo.notif;
        if (it.novo.ctrl != null) drug.ctrl = it.novo.ctrl;
        if (!it.novo.pos) warn(id, `V9: item novo "${it.novo.n}" sem posologia`);
        aplicarControle(drug, id);
        checarVia(id, drug, drug.a);
        idUnico(id, drug, `c${i + 1}`);
        const sh = sharedId("amb-novo", drug);
        if (sh) drug.id = sh; else out.drugs.push(drug);
      } else if (it.base) {                // variante do base com posologia DA CONDIÇÃO
        const b = D.drugs[it.base];
        if (!b) { err(id, `V3: base inexistente "${it.base}"`); continue; }
        if (BANNED_RE.some(re => re.test(b.n))) { err(id, `V2: droga banida "${b.n}"`); continue; }
        v14(id, it, b, "base", it.base);
        if (seen.has(it.base)) { err(id, `V4: molécula duplicada na classe (${b.n})`); continue; }
        seen.add(it.base);
        BASE_USE[it.base] = (BASE_USE[it.base] || 0) + 1;
        if (!it.pos && BASE_USE[it.base] > 0 && (b.a?.[0]?.pos?.[0]?.t || "").length < 60) warn(id, `V5: "${b.n}" sem pos específica (herda "${(b.a?.[0]?.pos?.[0]?.t || "").slice(0, 40)}…")`);
        drug = JSON.parse(JSON.stringify(b));
        drug.id = `cur_${id}__${it.base}`;
        drug.origem = "curado";
        if (it.linha) drug.linha = it.linha; // Fatia 9: hierarquia curada vira selo na UI
        if (it.pos && drug.a?.length) drug.a = drug.a.map((a, ai) => (it.posTodas || ai === 0) ? { ...a, pos: [{ t: it.pos }] } : a);
        if (it.dose) drug.dose = it.dose;
        const notas = [it.motivo, it.ped ? `Pediatria: ${it.ped}` : "", it.nota].filter(Boolean);
        if (notas.length) drug.nota = (drug.nota ? drug.nota + " · " : "") + notas.join(" · ");
        aplicarControle(drug, id);
        if (it.pos) checarVia(id, drug, (drug.a || []).filter((a, ai) => it.posTodas || ai === 0));
        idUnico(id, drug, `c${i + 1}`);
        const sh = sharedId("amb-base", drug);
        if (sh) drug.id = sh; else out.drugs.push(drug);
      } else if (it.ref) {                 // referência direta a id curado já criado
        drug = { __ref: `cur_${id}__${it.ref}` };
      }
      if (drug) drugs.push(drug.id || drug.__ref);
    }
    out.classes.push({ key, nome: (isOrient ? k.nome : k.nome), d: drugs, semPreset: k.semPreset || undefined }); // Fatia 9: semPreset segue para o runtime (kit não escolhe por ela)
    clsKeys.push(key);
  }

  /* ---- hospitalar (substitui HD.map[id]) ---- */
  for (const [i, k] of (c.hospitalar?.classes || []).entries()) {
    const key = `curh_${id}__c${i + 1}`;
    const ids = [];
    for (const it of (k.itens || [])) {
      if (it.novo || it.hosp) hospOrigem.push({ c: core(it.origemAgente || (it.novo && it.novo.n) || (H.drugs[it.hosp] || {}).n || ""), dual: !!it.viaDupla });
      if (it.novo) {                       // droga hospitalar NOVA (não cadastrada no HOSP_DB)
        const d = { id: `curh_${id}__${it.novo.id}`, n: it.novo.n, a: [it.novo.pos || "Conforme protocolo"].filter(Boolean), ap: it.novo.ap || "", via: it.novo.via || "EV", nota: [it.motivo, it.ped ? `Pediatria: ${it.ped}` : ""].filter(Boolean).join(" · "), origem: "curado" };
        if (it.dose || it.novo.dose) d.dose = it.dose || it.novo.dose;
        if (it.linha) d.linha = it.linha; // Fatia 9: hierarquia curada
        if (it.novo.notif != null) d.notif = it.novo.notif; // V13: marcação explícita (lote assinado)
        if (it.novo.ctrl != null) d.ctrl = it.novo.ctrl;
        if (BANNED_RE.some(re => re.test(d.n))) { err(id, `V2: droga banida (hosp novo) "${d.n}"`); continue; }
        checarVia(id, d, d.a);
        idUnico(id, d, `h${i + 1}`);
        const sh = sharedId("hosp-novo", d);
        if (sh) d.id = sh; else out.hospDrugs.push(d);
        ids.push(d.id);
      } else if (!H.drugs[it.hosp]) { err(id, `V3: hosp inexistente "${it.hosp}"`); continue; }
      else {
        const nat = H.drugs[it.hosp];
        if (BANNED_RE.some(re => re.test(nat.n))) { err(id, `V2: droga banida (hosp) "${nat.n}"`); continue; }
        v14(id, it, nat, "hosp", it.hosp);
        if (it.pos || it.motivo || it.nota || it.dose) {
          /* variante da condição: posologia DA síndrome primeiro (pos explícita ou
             dose.texto do import estruturado), opções nativas do cadastro depois. */
          const posTxt = it.pos || (it.dose && it.dose.texto) || "";
          const v = JSON.parse(JSON.stringify(nat));
          v.id = `curh_${id}__${it.hosp}`;
          v.origem = "curado";
          if (it.linha) v.linha = it.linha; // Fatia 9: hierarquia curada
          const pos = [posTxt].filter(Boolean);
          v.a = [...pos, ...((nat.a || []).filter(x => !pos.includes(x)))].filter(Boolean);
          if (!v.a.length) v.a = ["Conforme protocolo"];
          const notas = [it.motivo, it.nota].filter(Boolean);
          if (notas.length) v.nota = (v.nota ? v.nota + " · " : "") + notas.join(" · ");
          if (it.dose) v.dose = it.dose;
          if (posTxt) checarVia(id, v, [posTxt]);
          idUnico(id, v, `h${i + 1}`);
          const sh = sharedId("hosp-base", v);
          if (sh) v.id = sh; else out.hospDrugs.push(v);
          ids.push(v.id);
        } else ids.push(it.hosp);
      }
    }
    if (ids.length) { out.hospClasses.push({ key, nome: k.nome, d: ids, semPreset: k.semPreset || undefined }); hospKeys.push(key); }
  }
  if (hospKeys.length) out.hospMap[id] = hospKeys;

  /* ---- V15: via dupla precisa existir nas DUAS camadas (Fatia 3) ----
     Todo item marcado viaDupla pelo import (variante hospitalar IV + variante
     ambulatorial VO do mesmo medicamento-fonte) exige a contraparte na outra
     camada: a molécula não pode ter desaparecido nem da receita de alta nem da
     prescrição hospitalar. Content antigo não tem viaDupla → gate silencioso
     até o reimport (Fatia 4). */
  const camadaTem = (lista, c) => lista.some((x) => x.c && x.c === c);
  for (const x of ambOrigem) if (x.dual && x.c && !camadaTem(hospOrigem, x.c)) {
    err(id, `V15: via dupla "${x.c}" presente só na camada ambulatorial — contraparte hospitalar ausente`);
    REVISAO.push({ cond: id, regra: "V15", id: "", droga: x.c, detalhe: "via dupla só na camada ambulatorial" });
  }
  for (const x of hospOrigem) if (x.dual && x.c && !camadaTem(ambOrigem, x.c)) {
    err(id, `V15: via dupla "${x.c}" presente só na camada hospitalar — contraparte ambulatorial (receita de alta) ausente`);
    REVISAO.push({ cond: id, regra: "V15", id: "", droga: x.c, detalhe: "via dupla só na camada hospitalar" });
  }

  /* ---- protocolo substituto ---- */
  const proto = {
    id, n: c.nome, cat: c.cat || "Emergência",
    alias: c.alias || "", cid: c.cid || [], cls: clsKeys,
    alerta: c.alerta || "", naoUsar: (c.naoUsar || []).join("; "),
    redFlags: c.redFlags || [], origem: "curado", curStatus: c.status,
  };
  out.protos.push(proto);
  digest.push({ ...c, _clsKeys: clsKeys, _hospKeys: hospKeys });
}

/* ---- relatório ---- */
const r = { conds: digest.length, errors, warns, status: digest.map(c => `${c.id}:${c.status}`) };
if (reviewMode) {
  for (const w of warns.filter(x => / V13: /.test(x))) {
    const [, cond, msg] = w.match(/^\[([^\]]+)\] (.*)$/) || [];
    REVISAO.push({ cond, regra: "V13", id: "", droga: (msg.match(/"([^"]+)"/) || [])[1] || "", detalhe: msg });
  }
  mkdirSync(resolve(root, "reports/curadoria"), { recursive: true });
  writeFileSync(resolve(root, "reports/curadoria/REVISAO-GATE.json"), JSON.stringify(REVISAO, null, 1), "utf8");
  const csv = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const linhas = ["condicao;regra;id;droga;problema;decisao;assinatura_crm"].concat(
    REVISAO.map(x => [x.cond, x.regra, x.id, x.droga, x.detalhe, "", ""].map(csv).join(";")));
  writeFileSync(resolve(root, "reports/curadoria/REVISAO-GATE.csv"), "﻿" + linhas.join("\n"), "utf8");
  console.log(JSON.stringify({ revisao: REVISAO.length, porRegra: REVISAO.reduce((m, x) => (m[x.regra] = (m[x.regra] || 0) + 1, m), {}), errors: errors.length }, null, 1));
  process.exit(0);
}
if (errors.length) { console.error(JSON.stringify(r, null, 1)); process.exit(1); }
/* --avisos: extrai TODOS os avisos atuais em JSON no stdout (nada é gravado).
   Consumidor: scripts/content/gera-revisao-priorizada.mjs (CSV priorizado p/ assinatura clínica). */
if (process.argv.includes("--avisos")) { console.log(JSON.stringify({ conds: r.conds, errors: errors.length, avisos: warns }, null, 1)); process.exit(errors.length ? 1 : 0); }
if (checkOnly) { console.log(JSON.stringify({ conds: r.conds, errors: 0, warns: warns.length }, null, 1)); process.exit(0); }

 /* ---- exite curated-data.js ---- */
/* RXMAP: cada classe curada entra na taxonomia com queixa = nome da condição
   → o modal gera "⚡ Usar kit: <Condição>" = 1º item (1ª linha) de cada classe. */
const rxmap = {};
for (const c of digest) (c._clsKeys || []).forEach((k, i) => { rxmap[k] = { sec: "emergencia", ord: 100 + i, q: c.nome }; });
const applyRx = `
  var rm = ${JSON.stringify(rxmap)};
  Object.keys(rm).forEach(function(k){ window.PSX_RXMAP[k] = rm[k]; });
  if (window.PSX_RXSEC && !window.PSX_RXSEC.some(function(s){ return s.id === "emergencia"; })) {
    var i = window.PSX_RXSEC.findIndex(function(s){ return s.id === "outros"; });
    window.PSX_RXSEC.splice(i < 0 ? window.PSX_RXSEC.length : i, 0, { id: "emergencia", n: "Emergência" });
  }`;
const js = `/* GERADO por scripts/content/build.mjs — NÃO EDITAR. Fonte: content/condicoes/*.json (curadoria assinada). */
(function(){
 "use strict";
 var DB = window.PROTO_DB, HD = window.HOSP_DB;
 var drugs = ${JSON.stringify(out.drugs)};
 drugs.forEach(function(d){ DB.drugs[d.id] = d; });
 ${JSON.stringify(out.classes)}.forEach(function(c){ DB.classes[c.key] = { n: c.nome, d: c.d, semPreset: c.semPreset }; });
 var hospDrugs = ${JSON.stringify(out.hospDrugs)};
 hospDrugs.forEach(function(d){ HD.drugs[d.id] = d; });
 ${JSON.stringify(out.hospClasses)}.forEach(function(c){ HD.classes[c.key] = { n: c.nome, d: c.d, semPreset: c.semPreset }; });
 var protos = ${JSON.stringify(out.protos)};
 protos.forEach(function(p){
   var i = DB.protocols.findIndex(function(x){ return x.id === p.id; });
   if (i >= 0) DB.protocols[i] = p; else DB.protocols.push(p);
 });
 var map = ${JSON.stringify(out.hospMap)};
 Object.keys(map).forEach(function(k){ HD.map[k] = map[k]; });
 if (window.PSX_RXMAP && window.PSX_RXSEC) { ${applyRx} }
 else { window.addEventListener("load", function(){ ${applyRx} }); }
 window.PSX_CURATED = { ids: protos.map(function(p){ return p.id; }), status: ${JSON.stringify(Object.fromEntries(digest.map(c => [c.id, c.status])))} };
})();`;
writeFileSync(resolve(protoDir, "curated-data.js"), js, "utf8");

/* ---- digest para assinatura ---- */
mkdirSync(resolve(root, "reports/curadoria"), { recursive: true });
const dig = ["# DIGEST DE CURADORIA — para assinatura do Dr. Felipe", "", `_Gerado em ${new Date().toISOString()}; build: ${digest.length} condição(ões)._`, ""];
for (const c of digest) {
  dig.push(`## ${c.nome} (\`${c.id}\`) — status: **${c.status}**`);
  dig.push(`**Fontes:** ${(c.meta?.fontes || []).join(" · ") || "—"}`);
  dig.push(`**Conduta:** ${c.alerta}`);
  dig.push(`**Red flags:** ${(c.redFlags || []).map(x => "• " + x).join("  \n") || "—"}`);
  if ((c.naoUsar || []).length) dig.push(`**Não usar:** ${c.naoUsar.join(" · ")}`);
  dig.push("");
  dig.push("### Ambulatorial (alta)");
  (c.ambulatorial?.classes || []).forEach(k => {
    dig.push(`\n**${k.nome}**${k.semPreset ? " _(sem preset)_" : ""}`);
    (k.itens || []).forEach(i => dig.push(`- ${i.linha === 1 ? "**[1ª linha]** " : ""}${i.novo?.n || (i.base && (D.drugs[i.base]?.n || i.base)) || i.ref} — ${i.novo?.pos || i.pos || "(posologia do cadastro)"}${i.ped ? ` · _Ped: ${i.ped}_` : ""}${i.motivo ? ` · _(${i.motivo})_` : ""}`));
  });
  if ((c.hospitalar?.classes || []).length) {
    dig.push("\n### Hospitalar (EV)");
    c.hospitalar.classes.forEach(k => dig.push(`- **${k.nome}:** ${k.itens.map(i => `${i.novo ? i.novo.n + (i.novo.pos ? ` — ${i.novo.pos}` : "") : (H.drugs[i.hosp]?.n || i.hosp) + (i.linha === 1 ? " (1ª linha)" : "")}${i.motivo ? ` (${i.motivo})` : ""}`).join(" · ")}`));
  }
  dig.push("\n---\n");
}
writeFileSync(resolve(root, "reports/curadoria/DIGEST-CURADORIA.md"), dig.join("\n"), "utf8");
console.log(JSON.stringify(r, null, 1));
