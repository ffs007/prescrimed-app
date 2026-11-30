#!/usr/bin/env node
/* Fase final da fusão workspace ↔ webapp:
   1) Aprovação: rascunho → aprovado (assinatura em massa do Dr. Felipe, 2026-11-06)
   2) Deduplicação intra-classe:
      - wired (base) vs novo com a mesma molécula → remove o novo (o wired já
        carrega a posologia do workspace)
      - novo vs novo com a mesma molécula → mantém o 1º (linha 1 vem primeiro)
      - orientações (novo.id ori_*): dedup pelo TEXTO da orientação, não pelo
        rótulo genérico "Orientação ao paciente" (Fatia 3 — o dedup por nome
        colapsava 1.672 orientações distintas em ~298)
   Grava relatório em reports/curadoria/FINISH-FUSAO.md (ou FINISH-FUSAO-<dir>.md
   quando --cond aponta para outra pasta — fixture de teste/dry-run).
   Uso:
     node scripts/workspace/finish.mjs
     node scripts/workspace/finish.mjs --cond .tmp/condicoes
*/
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { join, resolve, dirname, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assinaturaForma, carregarMotor } from "./lib/engine.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const valor = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const COND = resolve(root, valor("--cond", "content/condicoes"));
const COND_PADRAO = resolve(root, "content/condicoes");
const REL_DIR = resolve(root, valor("--rel", "reports/curadoria"));

/* nome por id do motor (amb + hosp) — o motor é a fonte completa (inclui leg_*);
   mappings.json só complementa ids que o motor não cobre */
const MAP = JSON.parse(readFileSync(join(root, "reports", "auditoria-clinica", "mappings.json"), "utf8"));
const id2name = new Map();
for (const p of MAP.protocolos) for (const c of p.classes || []) for (const m of c.meds || []) if (!id2name.has(m.id)) id2name.set(m.id, m.nome);
for (const hp of Object.values(MAP.hospMap || {})) for (const c of hp.classes || []) for (const m of c.meds || []) if (!id2name.has(m.id)) id2name.set(m.id, m.nome);
const motorNome = carregarMotor();
const nomePorId = new Map();
for (const [id, d] of Object.entries(motorNome.D.drugs || {})) if (!nomePorId.has(id)) nomePorId.set(id, d.n || id);
for (const [id, d] of Object.entries(motorNome.H.drugs || {})) if (!nomePorId.has(id)) nomePorId.set(id, d.n || id);
for (const [id, n] of id2name) if (!nomePorId.has(id)) nomePorId.set(id, n);

const ROUTE = /\b(ev|iv|im|sc|vo|sl|inalatoria|inalatorio|topica|topico|retal|sublingual|nebulizacao|nebulizado|spray|injetavel|injecao|infusao|gotas|colirio|oftalmico|otologico|pomada|creme|gel|comprimido|capsula|xarope|suspensao|oral|nasal|fortificada|fortificado|parenteral|venoso|intravenoso|intramuscular|subcutaneo|autoinjetor|alto fluxo|umidificado|solucao|soro|medicinal|aquosa|profilaxia|via)\b/g;
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\(.*?\)/g, " ")
  .replace(/\b\d+([.,]\d+)?\s*(mg|mcg|g|ml|ui|%|mg\/ml|kcal|l\/min)\b/g, " ")
  .replace(/\b\d+([.,]\d+)?\b/g, " ")
  .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const core = (s) => norm(s).replace(ROUTE, " ").replace(/\s+/g, " ").trim();
/* dedup de orientações por conteúdo: preserva DÍGITOS ("2 litros" ≠ "3 litros") */
const normTxt = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\s+/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/* ---------- dedup de UMA classe (função pura; testada em engine.test.mjs) ----------
   A chave é molécula + assinatura de FORMA: "Salbutamol spray" e "Salbutamol
   Gotas" são produtos distintos e convivem; o core() sozinho colapsaria os dois
   em "salbutamol" (removeria a forma como palavra de rota). */
export function dedupClasse(itens, nomePorId) {
  const cores = new Map();
  const keep = [];
  const eventos = [];
  const ordered = [...(itens || [])].map((it, i) => ({ it, i }))
    .sort((a, b) => (a.it.linha || 9) - (b.it.linha || 9) || a.i - b.i);
  for (const { it } of ordered) {
    let c = null, kind = null;
    if (it.base) {
      /* nomes podem vir como id cru (leg_…): underscore quebra \b e esconde a
         forma — normaliza antes de calcular as duas metades da chave */
      const nome = String(nomePorId.get(it.base) || it.base).replace(/_/g, " ");
      c = core(nome) + "|" + assinaturaForma(nome);
      kind = "wired";
    }
    else if (it.novo) {
      /* orientação: o rótulo é genérico — a identidade é o texto */
      c = /^ori_/.test(it.novo.id || "")
        ? normTxt([it.novo.n, it.novo.pos].filter(Boolean).join(" "))
        : core(it.novo.n) + "|" + assinaturaForma(String(it.novo.n || "").replace(/_/g, " "));
      kind = "novo";
    }
    else { keep.push(it); continue; }
    if (!c) { keep.push(it); continue; }
    const prev = cores.get(c);
    if (!prev) { cores.set(c, { kind, keepIt: it }); keep.push(it); continue; }
    if (prev.kind === "novo" && kind === "wired") {
      /* wired chega depois do novo: o wired é melhor — troca */
      const idx = keep.findIndex((x) => x === prev.keepIt);
      if (idx >= 0) keep.splice(idx, 1);
      cores.set(c, { kind, keepIt: it });
      keep.push(it);
      eventos.push({ tipo: "swap", chave: c });
    } else {
      eventos.push({ tipo: kind === "novo" && prev.kind === "novo" ? "drop-nn" : "drop-wn", chave: c });
    }
  }
  if (keep.length && !keep.some((x) => x.linha === 1)) keep[0].linha = 1; // V1 sempre garantido
  return { itens: keep, eventos };
}

function main() {
  const stats = { aprovadas: 0, jaAprovadas: 0, dedupWiredNovo: 0, dedupNovoNovo: 0, classes: 0 };
  const log = ["# FUSÃO FINAL — aprovação + deduplicação", "", `_Executado em ${new Date().toISOString()}${COND !== COND_PADRAO ? ` — pasta: ${basename(COND)}` : ""}_`, ""];

  for (const f of readdirSync(COND).filter((x) => x.endsWith(".json"))) {
    const j = JSON.parse(readFileSync(join(COND, f), "utf8"));
    const antes = j.status;
    if (antes === "rascunho") {
      j.status = "aprovado";
      if (j.meta) {
        j.meta.revisao = "Dr. Felipe (aprovado em 2026-11-06)";
        j.meta.assinatura = { nome: "Dr. Felipe", crm: "registro em chat — 2026-11-06 (CRM a constar no perfil)", data: "2026-11-06", escopo: "aprovação das condições do default-workspace + lotes de curadoria" };
      }
      stats.aprovadas++;
    } else stats.jaAprovadas++;

    /* dedupe por classe */
    for (const sec of ["ambulatorial", "hospitalar"]) {
      for (const [ci, k] of (j[sec]?.classes || []).entries()) {
        stats.classes++;
        const { itens: keep, eventos } = dedupClasse(k.itens, nomePorId);
        for (const e of eventos) {
          if (e.tipo === "swap") {
            log.push(`[swap] ${j.id} ${sec}[${ci}] "${k.nome}": novo → substituído pelo wired (${e.chave})`);
            stats.dedupWiredNovo++;
          } else {
            log.push(`[drop] ${j.id} ${sec}[${ci}] "${k.nome}": ${e.tipo === "drop-nn" ? "novo duplicado" : "novo sombreado por wired"} (${e.chave})`);
            if (e.tipo === "drop-nn") stats.dedupNovoNovo++; else stats.dedupWiredNovo++;
          }
        }
        k.itens = keep;
      }
    }
    writeFileSync(join(COND, f), JSON.stringify(j, null, 1) + "\n", "utf8");
  }
  log.splice(3, 0, "",
    `**Aprovadas agora:** ${stats.aprovadas} · já aprovadas: ${stats.jaAprovadas}`,
    `**Dedup:** ${stats.dedupWiredNovo} wired×novo · ${stats.dedupNovoNovo} novo×novo (em ${stats.classes} classes)`,
    "");
  const relNome = COND === COND_PADRAO ? "FINISH-FUSAO.md" : "FINISH-FUSAO-" + basename(COND) + ".md";
  mkdirSync(REL_DIR, { recursive: true });
  writeFileSync(join(REL_DIR, relNome), log.join("\n"), "utf8");
  console.log(JSON.stringify(stats, null, 1));
}

const ehPrincipal = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (ehPrincipal) main();
