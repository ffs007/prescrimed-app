#!/usr/bin/env node
/* V8 (pediatria) — marca `adulto_only: true` nas condições cujo protocolo é EXCLUSIVO
   de adulto por definição clínica (assinatura do lote — Dr. Felipe), fechando o aviso V8.
   Condições que REALMENTE atendem crianças NÃO são marcadas e continuam com o aviso V8
   ativo (gap de dose pediátrica a preencher — ver relatório do lote).
   Injeção textual após o "id" da raiz; idempotente; valida JSON.parse antes de gravar.
   Uso: node scripts/content/aplica-v8-adulto.mjs */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dir = resolve(raiz, "content/condicoes");

/* Critério do lote (conservador): só marca o que é pós-puberal/ específico de adulto
   por fisiologia ou por definição do protocolo. Em dúvida → NÃO marca (aviso fica ativo). */
const ADULTO_ONLY = [
  "contracepcao-emergencia.json", // Contracepção de Emergência — pós-menarca
  "dismenorreia.json",            // Dismenorreia — pós-menarca
  "corrimento-vaginal.json",      // protocolo pós-menarca (vaginite pré-puber = outro protocolo)
  "herpes-genital.json",          // ITS — pós-puber
  "mastite.json",                 // lactação/puérpera
  "orquiepididimite.json",        // epididimite infecciosa (dor testicular em criança = torsão, via cirúrgica)
  "prostatite.json",              // próstata
  "avc.json",                     // AVC agudo — trombólise/protocolo ≥ 18 anos
  "exp-trigemeo.json",            // neuralgia do trigêmeo — condição do adulto (>40 anos)
  "leg_39.json",                  // IC descompensada — IC pediátrica = cardiopatia congênita, via ped especializada
];

let aplicados = 0, jaTinha = 0, erros = [];
for (const f of ADULTO_ONLY) {
  const caminho = join(dir, f);
  const texto = readFileSync(caminho, "utf8");
  if (texto.includes('"adulto_only": true')) { jaTinha++; continue; }
  const m = texto.match(/^(\s*)"id": "[^"]+",$/m);
  if (!m) { erros.push(`${f}: linha "id" não encontrada`); continue; }
  const novo = texto.replace(m[0], m[0] + "\n" + m[1] + '"adulto_only": true,');
  JSON.parse(novo); // valida antes de gravar
  writeFileSync(caminho, novo, "utf8");
  aplicados++;
}
console.log(JSON.stringify({ total: ADULTO_ONLY.length, aplicados, jaTinha, erros }, null, 1));
if (erros.length) process.exit(1);
