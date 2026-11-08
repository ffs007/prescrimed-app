#!/usr/bin/env node
/* Relatório de assinatura clínica — posologias com dose não-estruturada (status "falha").
   Uso: node scripts/workspace/relatorio-falhas.mjs [--saida reports/curadoria/POSOLOGIAS-FALHA-<data>.md]
   Fonte: content/condicoes/*.json (itens ambulatorial+hospitalar com dose.status="falha").
   A extração resolve base/novo/hosp → nome do fármaco carregando os dados do protótipo. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const COND = path.join(ROOT, "content", "condicoes");

/* carrega os dados do protótipo (base de fármacos) com um shim mínimo de window */
global.window = { PROTO_DB: { drugs: {} }, HOSP_DB: { drugs: {} } };
for (const f of [
  "proto-data.js", "proto-data-2.js", "proto-data-3.js", "proto-data-4.js", "proto-data-5.js",
  "legacy-data.js", "expansion-data.js", "hosp-data.js", "hosp-expansion.js", "curated-data.js",
]) {
  try { await import(path.join(ROOT, "public", "prototype", f)); } catch { /* arquivo opcional */ }
}
const nomeDe = (id) => {
  const d = window.PROTO_DB.drugs[id] || window.HOSP_DB.drugs[id];
  return d ? d.n : id;
};

let rows = [];
for (const f of fs.readdirSync(COND)) {
  const j = JSON.parse(fs.readFileSync(path.join(COND, f), "utf8"));
  for (const [side, lado] of [["ambulatorial", "amb"], ["hospitalar", "hosp"]]) {
    for (const cl of (j[side] || {}).classes || []) {
      for (const it of cl.itens || []) {
        const d = it.dose;
        if (!d || d.status !== "falha") continue;
        const farmaco = it.novo ? it.novo.n : it.base ? nomeDe(it.base) : it.hosp ? nomeDe(it.hosp) : "?";
        rows.push({
          lado, cond: j.nome, condId: j.id, file: f, classe: cl.nome, farmaco,
          tipo: it.novo ? "novo" : it.base ? "base" : "hosp",
          /* itens hosp às vezes só têm a posologia em dose.texto (ex.: gentamicina 5 mg/kg) */
          pos: (it.pos || (it.novo && it.novo.pos) || d.texto || "").slice(0, 200),
          /* ⚖️ = dose por peso em pediatria (ocitocina é titulação obstétrica, não peso) */
          pedPeso: /gentamic|bicarbonat|c[aá]lcio|pot[aá]ssio|furosem|penicilina/i.test(String(farmaco)),
        });
      }
    }
  }
}

/* ondas: 1 = hospitalar/EV · 2 = ambulatorial de emergência · 3 = tópicas/curativos/dispositivos */
const o1 = rows.filter((r) => r.lado === "hosp");
const emergAmb = /Insulina|Toxina|trpv1|Preparo intestinal|Cauterizante|Ant[ií]doto|Antibi[oó]tico$/i;
const o2 = rows.filter((r) => r.lado === "amb" && emergAmb.test(r.classe));
const o3 = rows.filter((r) => !o1.includes(r) && !o2.includes(r));

const li = (r) =>
  `- **${r.farmaco}** (${r.classe}) — ${r.cond}${r.pedPeso ? " · ⚖️ **dose por peso (pediátrico crítico)**" : ""}\n  \`${r.pos}\``;

const hoje = new Date().toISOString().slice(0, 10);
let out = `# Relatório de assinatura — ${rows.length} posologias com dose não-estruturada ("falha")

**Data:** ${hoje} · **Fonte:** content/condicoes/*.json · **Extração:** scripts/workspace/relatorio-falhas.mjs

## O que significa "falha" aqui

O importador (scripts/workspace/import.mjs → lib/dose.mjs) converte cada posologia em **dose
estruturada** (valor + unidade + frequência, calculável por peso). Quando não acha valor
numérico com unidade, marca dose.status="falha". **O motor NÃO calcula errado**: o item cai
como texto pronto (como o legado), sem cálculo. O risco real é outro: sem estrutura, não há
cálculo automático de dose pediátrica por kg nem trava de dose máxima.

Todas as ${rows.length} têm o mesmo motivo: "sem valor numérico com unidade". A maioria é
**não-numérica por natureza** (tópica, curativo, ampolas por gravidade) — texto clínico correto
que o parser não deve forçar a número.

## Resumo

| Onda | Escopo | Qtde | Ação do médico |
|---|---|---|---|
| **1** | Hospitalar/EV (soros, eletrólitos, antibióticos) | ${o1.length} | Conferir o texto de cada posologia e assinar |
| **2** | Ambulatorial de emergência (insulina, toxina, antídotos) | ${o2.length} | Conferir texto e assinar |
| **3** | Tópicas, curativos e dispositivos | ${o3.length} | Decisão única em lote (não calculável por natureza) |

## Onda 1 — Hospitalar/EV (assinatura individual, ${o1.length})

> Doses de PS/sala vermelha. As ⚖️ são dose-por-peso: sem estrutura, o motor não calcula por kg
(pediatria) nem trava teto de dose.

${o1.map(li).join("\n")}

## Onda 2 — Ambulatorial de emergência (${o2.length})

${o2.map(li).join("\n")}

## Onda 3 — Tópicas, curativos e dispositivos (${o3.length})

Decisão clínica única: **posologia não-numérica por natureza** (camada fina, aplicação, troca de
curativo, cm de pomada ocular) — o texto É a dose; estruturar em mg/kg seria erro. Assinar em lote:

${o3.map((r) => `- ${r.farmaco} — ${r.cond} · \`${r.pos.slice(0, 90)}\``).join("\n")}

## Única posologia corrigível por texto (opcional)

- **Benzilpenicilina benzatina** (Uveíte, ws-oft_09): "2,4 milhões de UI" → reescrever como
  **"2.400.000 UI"** (UI é unidade aceita pelo parser) para virar dose estruturada. Dose fixa de
  adulto, não peso-dependente — valor clínico baixo; fazer só se conveniente.

## Achado de parser (pendência técnica, NÃO de conteúdo — registrar issue)

**Gentamicina (ws-tra_05 e ws-tra_06)** tem dose.texto="5 mg/kg; 1x/dia; 3 a 5 dias; max.
5 mg/kg/dia, até 400 mg por dia" com por_kg=true e dose_maxima corretos, mas valor=null —
o parser NÃO ESTRUTUROU uma posologia que já está no formato certo (mg/kg + teto).
**Furosemida (ws-resp_15)** idem: "40 mg, ou 1 a 2 vezes a dose oral…" tem mg inicial.
Ação: corrigir lib/dose.mjs para extrair valor quando por_kg=true (prioridade alta —
gentamicina pediátrica é cálculo por kg). Não é correção de conteúdo clínico.

## Assinatura

Onda 1: [ ] assinada por ______________________ CRM ______ em ____/____/____

Onda 2: [ ] assinada por ______________________ CRM ______ em ____/____/____

Onda 3: [ ] assinada por ______________________ CRM ______ em ____/____/____

---
Após a assinatura: (a) nada muda nos JSON — os textos seguem como estão (o motor já os usa como
texto pronto); (b) tarefa técnica separada: status "nao_calculavel" no schema/import para que
estes itens deixem de contar como "falha" nos próximos relatórios; (c) as ⚖️ da Onda 1 que você
quiser calcular por kg (ex.: gentamicina pediátrica) viram demanda de estruturação — decidir caso
a caso na assinatura.
`;

const saida = process.argv.includes("--saida")
  ? process.argv[process.argv.indexOf("--saida") + 1]
  : path.join(ROOT, "reports", "curadoria", `POSOLOGIAS-FALHA-${hoje}.md`);
fs.writeFileSync(saida, out);
console.log(`OK: ${rows.length} posologias → ${path.relative(ROOT, saida)}`);
console.log(`ondas: hosp=${o1.length} ambEmerg=${o2.length} topicas=${o3.length}`);
fs.writeFileSync(path.join(ROOT, "reports", "curadoria", "_falha-raw.json"), JSON.stringify(rows, null, 1));