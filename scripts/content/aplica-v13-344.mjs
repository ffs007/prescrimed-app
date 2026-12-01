#!/usr/bin/env node
/* V13 (Portaria SVS/MS 344/98) — aplica a marcação regulatória assinada pelo Dr. Felipe
   nos itens aprovados, fechando os 29 avisos SEM afrouxar o gate (controlado novo sem
   marca continua avisando). Idempotente: roda de novo sem duplicar.
   - Itens diretos (novo:{n:"..."}) em content/condicoes/*.json: injeta "notif"/"ctrl"
     ao lado do "n" (todas as ocorrências: ambulatorial + hospitalar), injeção textual.
   - Bases compartilhadas (item por "base"): corrige "notif":true → valor na base de
     legacy-data.js (leg_morfina → "A1", leg_zolpidem → "B1") — marcação da molécula.
   Uso: node scripts/content/aplica-v13-344.mjs */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dir = resolve(raiz, "content/condicoes");

/* Lote assinado (29 avisos do CSV): [arquivo, item "n", campo, valor] */
const CASOS = [
  ["agitacao.json", "Risperidona 1 mg", "ctrl", true],
  ["ansiedade.json", "Imipramina", "ctrl", true],
  ["ansiedade.json", "Venlafaxina", "ctrl", true],
  ["exp-trigemeo.json", "Duloxetina", "ctrl", true],
  ["insonia.json", "Zolpidem (VO ou sublingual)", "notif", "B1"],
  ["leg_2226.json", "Duloxetina", "ctrl", true],
  ["leg_2226.json", "Venlafaxina", "ctrl", true],
  ["ws-go_01.json", "Misoprostol", "ctrl", true],
  ["ws-go_02.json", "Misoprostol", "ctrl", true],
  ["ws-go_04.json", "Misoprostol", "ctrl", true],
  ["ws-neu_05.json", "Midazolam", "notif", "B1"],
  ["ws-neu_06.json", "Ácido valproico", "ctrl", true],
  ["ws-neu_06.json", "Midazolam", "notif", "B1"],
  ["ws-ped_09.json", "Diazepam retal", "notif", "B1"],
  ["ws-ped_09.json", "Midazolam", "notif", "B1"],
  ["ws-psq_02.json", "Carbonato de lítio", "ctrl", true],
  ["ws-psq_02.json", "Lorazepam", "notif", "B1"],
  ["ws-psq_03.json", "Lorazepam", "notif", "B1"],
  ["ws-psq_05.json", "Carbonato de lítio", "ctrl", true],
  ["ws-psq_06.json", "Lorazepam", "notif", "B1"],
  ["ws-psq_09.json", "Ácido valproico (divalproato de sódio)", "ctrl", true],
  ["ws-psq_09.json", "Carbonato de lítio", "ctrl", true],
  ["ws-psq_09.json", "Lorazepam", "notif", "B1"],
  ["ws-resp_08.json", "Midazolam", "notif", "B1"],
];
/* Bases compartilhadas em legacy-data.js (marcação da molécula, válida em qualquer condição) */
const BASES = [
  ["leg_morfina", "A1"],
  ["leg_zolpidem", "B1"],
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
let aplicados = 0, jaTinha = 0, erros = [];
const arquivoTocado = new Map(); // arquivo → texto novo

for (const [f, item, campo, valor] of CASOS) {
  const caminho = join(dir, f);
  const texto = arquivoTocado.get(f) ?? readFileSync(caminho, "utf8");
  const linhas = texto.split("\n");
  const alvo = `"n": "${item}"`;
  let achou = 0, feitoAqui = 0, jaAqui = 0;
  for (let i = 0; i < linhas.length; i++) {
    if (!linhas[i].trim().startsWith(alvo)) continue;
    achou++;
    const indent = linhas[i].match(/^\s*/)[0];
    const marcação = indent + `"${campo}": ${JSON.stringify(valor)},`;
    const janela = linhas.slice(i + 1, i + 3).join("\n"); // campos do MESMO objeto novo:{}
    if (janela.includes(`"${campo}": ${JSON.stringify(valor)}`)) { jaAqui++; continue; }
    if (janela.includes(`"${campo}":`)) { erros.push(`${f}: "${item}" já tem "${campo}" com OUTRO valor`); continue; }
    linhas.splice(i + 1, 0, marcação);
    feitoAqui++;
    i++; // linha inserida não é alvo, mas evita re-scan
  }
  if (!achou) { erros.push(`${f}: item "${item}" não encontrado (base movida?)`); continue; }
  aplicados += feitoAqui; jaTinha += jaAqui;
  arquivoTocado.set(f, linhas.join("\n"));
}
for (const [f, texto] of arquivoTocado) {
  JSON.parse(texto); // valida antes de gravar
  writeFileSync(join(dir, f), texto, "utf8");
}

/* Bases em legacy-data.js — substitui "notif":true APENAS dentro do objeto da base */
const legPath = join(raiz, "public", "prototype", "legacy-data.js");
let leg = readFileSync(legPath, "utf8");
const reChave = /"(leg_[a-zA-Z0-9_]+)":\{"n":"([^"]+)"/g;
const pos = [];
let m;
while ((m = reChave.exec(leg))) pos.push({ chave: m[1], n: m[2], idx: m.index });
for (const [chave, valor] of BASES) {
  const a = pos.findIndex((p) => p.chave === chave);
  if (a < 0) { erros.push(`legacy-data.js: base "${chave}" não encontrada`); continue; }
  const ini = pos[a].idx, fim = a + 1 < pos.length ? pos[a + 1].idx : leg.length;
  const slice = leg.slice(ini, fim);
  if (slice.includes(`"notif":"${valor}"`)) { jaTinha++; continue; }
  if (!slice.includes(`"notif":true`)) { erros.push(`legacy-data.js: "${chave}" sem "notif":true para corrigir`); continue; }
  leg = leg.slice(0, ini) + slice.replace(`"notif":true`, `"notif":"${valor}"`) + leg.slice(ini + slice.length);
  aplicados++;
}
writeFileSync(legPath, leg, "utf8");

console.log(JSON.stringify({ casosJson: CASOS.length, casosBase: BASES.length, aplicados, jaTinha, erros }, null, 1));
if (erros.length) process.exit(1);
