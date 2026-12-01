// Fatia 5, ETAPA 2 — aplica o cid aprovado nos ws-*.json (uso: node scripts/content/aplica-cids-ws.mjs)
// Injeção TEXTUAL: troca apenas `"cid": [],` pelo bloco `[código, "descrição"]`
// com a mesma indentação das condições legadas — o restante do arquivo não é tocado.
// Valida: cobertura dos 149, JSON parseável depois, e o código aplicado == mapa aprovado.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { MAPA, DESCRICAO } from "./gera-cids-ws.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dir = resolve(root, "content/condicoes");
const files = readdirSync(dir).filter(f => /^ws-.*\.json$/.test(f)).sort();

const bloco = (cid) => [
  ' "cid": [',
  '  [',
  `   "${cid}",`,
  `   "${DESCRICAO[cid]}"`,
  '  ]',
  ' ],',
].join("\n");

let aplicados = 0, jaTinha = 0, erros = [];
for (const f of files) {
  const path = resolve(dir, f);
  const texto = readFileSync(path, "utf8");
  const aprovado = MAPA[f] && MAPA[f][0];
  if (!aprovado) { erros.push(`${f}: sem CID aprovado no mapa`); continue; }
  if (texto.includes('"cid": []')) {
    if (!texto.includes('"cid": [],')) { erros.push(`${f}: formato de cid vazio não reconhecido`); continue; }
    const novo = texto.replace('"cid": [],', bloco(aprovado));
    const j = JSON.parse(novo); // valida
    const got = (j.cid || []).map(x => x[0]);
    if (got.join(",") !== aprovado) { erros.push(`${f}: aplicado [${got}] != aprovado [${aprovado}]`); continue; }
    writeFileSync(path, novo, "utf8");
    aplicados++;
  } else {
    const j = JSON.parse(texto);
    const got = (j.cid || []).map(x => x[0]).join(",");
    if (got === aprovado) jaTinha++;
    else erros.push(`${f}: cid já presente mas diferente do aprovado [${got}]`);
  }
}
console.log(JSON.stringify({ total: files.length, aplicados, jaTinha, erros }, null, 1));
if (erros.length || aplicados + jaTinha !== files.length) process.exit(1);
