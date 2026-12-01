#!/usr/bin/env node
/* REVISAO-GATE-PRIORIZADO — extrai TODOS os avisos do validador (build.mjs --avisos)
   e grava reports/curadoria/REVISAO-GATE-PRIORIZADO.csv para assinatura clínica do Dr. Felipe.
   Prioridade clínica:
     P0 = V13 (controlados Portaria SVS/MS 344/98) + V6 (Orientações) + V8 (pediatria)
     P1 = V5 (posologia herdada/incompleta) + avisos de dose
     P2 = demais (cosmético/estrutura)
   NÃO altera content/condicoes nem curated-data.js — apenas extrai e prioriza.
   Uso: node scripts/content/gera-revisao-priorizada.mjs */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dir = resolve(raiz, "content/condicoes");

/* 1 — captura os avisos atuais (nada é gravado pelo build neste modo) */
const run = spawnSync(process.execPath, [join(raiz, "scripts/content/build.mjs"), "--avisos"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
if (run.status !== 0 || run.error) { console.error(run.stderr || String(run.error) || "build.mjs --avisos falhou"); process.exit(1); }
const dados = JSON.parse(run.stdout.slice(run.stdout.indexOf("{")));
if (dados.errors) { console.error("build.mjs --avisos reportou errors:", dados.errors); process.exit(1); }

/* 2 — mapeia id de condição → arquivo + nome legível */
const mapa = new Map();
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const j = JSON.parse(readFileSync(join(dir, f), "utf8"));
  if (j && j.id) mapa.set(j.id, { arquivo: f, nome: j.nome || "" });
}

/* 3 — classifica e monta as linhas */
const RE_AVISO = /^\[([^\]]+)\] (V\d+): (.*)$/;
const prioridadeDe = (gate, msg) =>
  gate === "V13" || gate === "V6" || gate === "V8" ? "P0"
  : gate === "V5" || /dose/i.test(msg) ? "P1"
  : "P2";
const camadaDe = (gate) =>
  gate === "V13" ? "droga — controlado (Portaria SVS/MS 344/98)"
  : gate === "V5" ? "classe/base — posologia herdada"
  : "condição";
const ORDEM = { P0: 0, P1: 1, P2: 2 };

const linhas = [];
for (const aviso of dados.avisos || []) {
  const m = String(aviso).match(RE_AVISO);
  if (!m) { console.error("aviso fora do formato esperado:", aviso); process.exit(1); }
  const [, id, gate, msg] = m;
  const info = mapa.get(id) || { arquivo: "", nome: id };
  linhas.push({
    Prioridade: prioridadeDe(gate, msg),
    Gate: gate,
    Arquivo: info.arquivo,
    Condicao: info.nome,
    Camada: camadaDe(gate),
    Item: (msg.match(/"([^"]+)"/) || [])[1] || "",
    Mensagem: msg,
    Decisao_Dr_Felipe: "",
    Observacao: "",
  });
}
linhas.sort((a, b) => ORDEM[a.Prioridade] - ORDEM[b.Prioridade] || a.Gate.localeCompare(b.Gate, "en", { numeric: true }) || a.Arquivo.localeCompare(b.Arquivo, "pt-BR"));

/* 4 — grava o CSV (UTF-8 com BOM p/ Excel; vírgula + RFC 4180 nas aspas) */
const csv = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
const saida = ["Prioridade,Gate,Arquivo,Condicao,Camada,Item,Mensagem,Decisao_Dr_Felipe,Observacao"]
  .concat(linhas.map((l) => [l.Prioridade, l.Gate, l.Arquivo, l.Condicao, l.Camada, l.Item, l.Mensagem, l.Decisao_Dr_Felipe, l.Observacao].map(csv).join(",")));
mkdirSync(resolve(raiz, "reports/curadoria"), { recursive: true });
writeFileSync(resolve(raiz, "reports/curadoria/REVISAO-GATE-PRIORIZADO.csv"), "﻿" + saida.join("\n"), "utf8");

/* 5 — resumo no console */
const porGate = {}, porPrioridade = {};
for (const l of linhas) { porGate[l.Gate] = (porGate[l.Gate] || 0) + 1; porPrioridade[l.Prioridade] = (porPrioridade[l.Prioridade] || 0) + 1; }
console.log(JSON.stringify({
  total: linhas.length,
  porPrioridade,
  porGate,
  p0: linhas.filter((l) => l.Prioridade === "P0").map((l) => `${l.Gate} · ${l.Arquivo || l.Condicao} · ${l.Item || ""} — ${l.Mensagem}`),
}, null, 1));
