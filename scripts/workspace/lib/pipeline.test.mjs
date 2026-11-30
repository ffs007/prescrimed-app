// Integração ponta a ponta da Fatia 3: import (via dupla → duas camadas,
// jaNaClasse por forma, origemAgente) → finish (dedup de orientações por TEXTO)
// → build (gates V1–V15). Roda em pasta temporária com fixture mínima —
// NUNCA toca default-workspace, content/condicoes nem curated-data.js.
// Rodar: npm run test:pipeline
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const IMPORT = join(raiz, "scripts/workspace/import.mjs");
const FINISH = join(raiz, "scripts/workspace/finish.mjs");
const BUILD = join(raiz, "scripts/content/build.mjs");
const NODE = process.execPath;

/* Fixture inspirada no caso real do DPOC (RESP-13): azitromicina/levofloxacino
   "VO ou IV" + salbutamol spray × nebulização na mesma classe. */
const FIXTURA = {
  sindrome: {
    id: "TST-99", area: "Teste", nome: "Síndrome de teste Fatia 3",
    aliases: [], contexto: [], populacao: [], status: "ativo", risk_class: "C", versao: "0.2.0",
    medicamentos: [
      { agente: "azitromicina", via: "VO ou IV", classe: "macrolideo", papel: "primeira_linha", dose: "500 mg", frequencia: "1x/dia", duracao: "3 dias" },
      { agente: "levofloxacino", via: "VO ou IV", classe: "fluoroquinolona_respiratoria", papel: "primeira_linha", dose: "500 mg", frequencia: "1x/dia", duracao: "5 dias" },
      { agente: "salbutamol spray 100 mcg com espaçador", via: "inalatória com espaçador", classe: "agonista_beta2_curta_acao", papel: "primeira_linha", dose: "4-8 jatos", frequencia: "a cada 20 min", duracao: "conforme resposta" },
      { agente: "salbutamol solução para nebulização 5 mg/mL", via: "inalatória por nebulização", classe: "agonista_beta2_curta_acao", papel: "primeira_linha", dose: "2,5-5 mg", frequencia: "a cada 20 min", duracao: "conforme resposta" },
      { agente: "ipratrópio solução para nebulização 0,25 mg/mL", via: "inalatória por nebulização", classe: "antagonista_muscarinico_curta_acao", papel: "primeira_linha", dose: "500 mcg", frequencia: "a cada 20 min", duracao: "3 doses" },
      { agente: "ipratrópio spray 20 mcg", via: "inalatória com espaçador", classe: "antagonista_muscarinico_curta_acao", papel: "alternativa", dose: "4-8 jatos", frequencia: "a cada 20 min", duracao: "conforme resposta" },
      { agente: "amoxicilina-clavulanato", via: "VO", classe: "penicilina_com_inibidor_de_betalactamase", papel: "primeira_linha", dose: "875/125 mg", frequencia: "2x/dia", duracao: "7 dias" },
    ],
    orientacoes: {
      fazer: ["Hidratar com 2 litros de água por dia", "Retornar se febre por mais de 3 dias", "Hidratar com 2 litros de água por dia", "Evitar fumo dentro de casa"],
      evitar: ["Não usar antibiótico sem indicação médica", "Não usar antibiótico sem indicação médica"],
    },
    populacoes_especiais: [], exames: [], efeitos_adversos: [], conduta_efeito_adverso: [],
    documentos: {}, anamnese: [], exame_fisico: [], referencias: [], alertas_sistema: [], auditoria: [],
    nao_farmacologico: [], procedimentos: [], metas: [], fluxo: [],
  },
};

const run = (script, args, ok = true) => {
  try {
    return { status: 0, out: execFileSync(NODE, [script, ...args], { encoding: "utf8" }) };
  } catch (e) {
    if (ok) throw new Error(`${script} ${args.join(" ")} falhou (${e.status}):\n${e.stderr || e.stdout}`);
    return { status: e.status, out: e.stdout, err: e.stderr };
  }
};

test("pipeline Fatia 3 ponta a ponta em pasta temporária (import → finish → build + V15 negativo)", () => {
  const tmp = mkdtempSync(join(tmpdir(), "psx-fatia3-"));
  try {
    const src = join(tmp, "src"), out = join(tmp, "out"), rel = join(tmp, "rel");
    for (const d of [src, out, rel]) mkdirSync(d, { recursive: true });
    writeFileSync(join(src, "TST-99_fixture.json"), JSON.stringify(FIXTURA, null, 1) + "\n", "utf8");

    /* 1) import: via dupla gera as DUAS camadas; formas distintas convivem */
    run(IMPORT, ["--src", src, "--out", out, "--rel", rel, "--forcar"]);
    const reg = JSON.parse(readFileSync(join(out, "ws-tst_99.json"), "utf8"));
    const ambItens = reg.ambulatorial.classes.flatMap((k) => k.itens);
    const hospItens = reg.hospitalar.classes.flatMap((k) => k.itens);

    const ambAzitro = ambItens.find((i) => i.origemAgente === "azitromicina");
    const hospAzitro = hospItens.find((i) => i.origemAgente === "azitromicina");
    assert.ok(ambAzitro, "azitromicina ausente da camada ambulatorial (via dupla não separou)");
    assert.ok(hospAzitro, "azitromicina ausente da camada hospitalar");
    assert.equal(ambAzitro.base, "azitromicina");
    assert.equal(hospAzitro.hosp, "azitromicina_ev");
    assert.equal(ambAzitro.viaDupla, true);
    assert.equal(hospAzitro.viaDupla, true);
    assert.equal(ambAzitro.viaOriginal, "VO ou IV");

    const ambLevo = ambItens.find((i) => i.origemAgente === "levofloxacino");
    const hospLevo = hospItens.find((i) => i.origemAgente === "levofloxacino");
    assert.ok(ambLevo?.base === "levofloxacino" && hospLevo?.hosp === "levofloxacino_ev");

    /* forma farmacêutica: spray (base aerossol) e nebulização (base frasco-gota)
       convivem na MESMA classe — cada uma na sua apresentação */
    const beta2 = reg.ambulatorial.classes.find((k) => /beta/i.test(k.nome));
    assert.equal(beta2.itens.length, 2, "salbutamol spray e nebulização devem ambos sobreviver");
    assert.ok(beta2.itens.some((i) => i.base === "leg_salbutamol_spray"));
    assert.ok(beta2.itens.some((i) => i.base === "leg_salbutamol_gotas"), "salbutamol nebulização casa na base frasco-gota (mesma apresentação)");
    const musca = reg.ambulatorial.classes.find((k) => /muscar/i.test(k.nome));
    assert.equal(musca.itens.length, 2, "ipratrópio nebulização (gotas) e ipratrópio spray devem ambos sobreviver");
    assert.ok(musca.itens.some((i) => i.base === "leg_brometo_de_ipratropio_gotas"));
    assert.ok(musca.itens.some((i) => i.novo && /spray/i.test(i.novo.n)), "ipratrópio spray NÃO pode casar com a base de gotas");
    assert.ok(ambItens.some((i) => i.base === "amoxclav"), "amox-clav deve casar com amoxclav (regressão Fatia 2)");
    for (const i of [...ambItens, ...hospItens]) {
      if (/^ori_/.test(i.novo?.id || "")) continue; // orientações não são medicamentos
      assert.ok(i.origemAgente, `item sem origemAgente: ${i.base || i.hosp || i.novo?.n}`);
    }

    /* 2) finish: aprovação + dedup de orientações por TEXTO */
    run(FINISH, ["--cond", out, "--rel", rel]);
    const reg2 = JSON.parse(readFileSync(join(out, "ws-tst_99.json"), "utf8"));
    assert.equal(reg2.status, "aprovado");
    const orient = reg2.ambulatorial.classes.find((k) => /orient/i.test(k.nome));
    const textos = orient.itens.map((i) => i.novo.pos);
    assert.equal(orient.itens.length, 4, "dedup por texto deve manter 4 orientações distintas (1 dup em fazer, 1 em evitar)");
    assert.ok(textos.some((s) => /2 litros/.test(s)));
    assert.ok(textos.includes("Evitar fumo dentro de casa"));
    assert.ok(textos.includes("Retornar se febre por mais de 3 dias"));

    /* 3) build --check: gates V1–V15 passam na saída do novo pipeline */
    run(BUILD, ["--cond", out, "--check"]);

    /* 4) negativo: contraparte hospitalar da via dupla sumiu → V15 bloqueia */
    const hospClasse = reg2.hospitalar.classes.find((k) => k.itens.some((i) => i.origemAgente === "azitromicina"));
    hospClasse.itens = hospClasse.itens.filter((i) => i.origemAgente !== "azitromicina");
    writeFileSync(join(out, "ws-tst_99.json"), JSON.stringify(reg2, null, 1) + "\n", "utf8");
    const falha = run(BUILD, ["--cond", out, "--check"], false);
    assert.notEqual(falha.status, 0, "build deve falhar sem a contraparte da via dupla");
    assert.match(falha.err + falha.out, /V15/);
    assert.match(falha.err + falha.out, /azitromicina/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("--cond sem --check é recusado (pasta alternativa nunca grava curated-data.js)", () => {
  const tmp = mkdtempSync(join(tmpdir(), "psx-fatia3-guard-"));
  try {
    const falha = run(BUILD, ["--cond", tmp], false);
    assert.notEqual(falha.status, 0);
    assert.match(falha.err, /--cond exige --check/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
