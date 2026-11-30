// Guardas do casamento agente → droga-base (auditoria 2026-11-30, Onda 1 / Fatia 1).
// Os casos de regressão reproduzem trocas de princípio/forma confirmadas em produção.
// Rodar: npm run test:pipeline
import { test } from "node:test";
import assert from "node:assert/strict";
import { carregarMotor, resolverAmbulatorial, resolverHospitalar, separarViaDupla, identidadeOk, formasEm } from "./engine.mjs";
import { dedupClasse } from "../finish.mjs";

const motor = carregarMotor();
const amb = (agente) => resolverAmbulatorial(motor, agente)?.id ?? null;
const hosp = (agente) => resolverHospitalar(motor, agente)?.id ?? null;

/* ---------- regressões: casamentos errados confirmados em produção ---------- */

test("amoxicilina-clavulanato casa com amoxclav e NUNCA com amoxicilina simples", () => {
  for (const agente of ["amoxicilina-clavulanato", "amoxicilina + clavulanato 875/125 mg", "amoxicilina com clavulanato"]) {
    const id = amb(agente);
    assert.equal(id, "amoxclav", `"${agente}" → ${id}`);
    assert.notEqual(id, "amoxicilina");
  }
});

test("SIU de levonorgestrel NÃO casa com comprimido de levonorgestrel", () => {
  assert.equal(amb("sistema intrauterino de levonorgestrel 52 mg"), null);
  assert.equal(amb("SIU levonorgestrel 52 mg"), null);
});

test("triancinolona para uso intralesional NÃO casa com pasta oral/orabase", () => {
  assert.equal(amb("triancinolona intralesional"), null);
  assert.equal(amb("triancinolona acetonida 4 mg/mL"), null);
  assert.equal(amb("triancinolona"), null);
});

test("tobramicina pomada oftálmica NÃO casa com colírio", () => {
  assert.equal(amb("tobramicina pomada oftálmica"), null);
  assert.equal(amb("tobramicina 0,3% pomada oftálmica"), null);
});

test("budesonida para nebulização NÃO casa com spray nasal", () => {
  assert.equal(amb("budesonida suspensão para nebulização"), null);
});

test("mononitrato de isossorbida NÃO casa com isossorbida 5 mg sublingual", () => {
  assert.equal(amb("mononitrato de isossorbida"), null);
  assert.equal(amb("mononitrato de isossorbida VO"), null);
});

test("associação incompleta não força casamento (losartana + hidroclorotiazida)", () => {
  assert.equal(amb("losartana + hidroclorotiazida"), null);
});

/* ---------- integridade: casamentos legítimos que a correção preserva ---------- */

test("casamentos legítimos do banco atual continuam resolvendo", () => {
  assert.equal(amb("dipirona"), "dipirona");
  assert.equal(amb("amoxicilina"), "amoxicilina");
  assert.equal(amb("cefalexina"), "cefalexina");
  assert.equal(amb("prednisona"), "prednisona");
  assert.equal(hosp("ceftriaxona"), "ceftriaxona_ev");
  assert.equal(hosp("azitromicina"), "azitromicina_ev");
  assert.equal(hosp("metilprednisolona"), "metilpred_ev");
  assert.equal(amb("salbutamol spray 100 mcg com espaçador"), "leg_salbutamol_spray");
  assert.equal(amb("hidrocortisona creme 1%"), "hidrocortisona_cr");
  assert.equal(amb("ipratrópio"), "leg_brometo_de_ipratropio_gotas");
  assert.equal(amb("cetorolaco 0,5% colírio"), "leg_trometamol_cetorolaco"); // a base "cetorolaco" é comprimido SUBLINGUAL — o match antigo era troca de forma, bloqueada pela correção
});

/* ---------- Fatia 3 — via dupla, dedup por texto, forma e identidade ---------- */

test("via dupla 'VO ou IV' separa em duas camadas; vias de mesma camada não separam", () => {
  assert.deepEqual(separarViaDupla("VO ou IV"), { oral: "VO", hosp: "IV", original: "VO ou IV" });
  assert.deepEqual(separarViaDupla("IV ou VO"), { oral: "VO", hosp: "IV", original: "IV ou VO" });
  assert.deepEqual(separarViaDupla("IV, IM ou VO"), { oral: "VO", hosp: "IV", original: "IV, IM ou VO" });
  assert.ok(separarViaDupla("IV (diluído) ou VO"));
  assert.equal(separarViaDupla("VO ou sonda nasogástrica"), null); // ambas orais
  assert.equal(separarViaDupla("IV ou IM"), null);                 // ambas hospitalares
  assert.equal(separarViaDupla("VO ou IM"), null);                 // IM não é exclusivo do PS
  assert.equal(separarViaDupla("SC ou IV"), null);                 // sem via oral
  assert.equal(separarViaDupla("VO"), null);
  assert.equal(separarViaDupla("irrigação vesical por sonda de três vias ou IV"), null); // "sonda" não é via oral
});

test("dedup de orientações é por TEXTO (dígitos preservados); fármacos continuam por molécula", () => {
  const ori = (id, pos) => ({ novo: { id, n: "Orientação ao paciente", pos } });
  const r = dedupClasse([
    { linha: 1, novo: { id: "ori_fazer_1", n: "Orientação ao paciente", pos: "Hidratar com 2 litros de água por dia" } },
    ori("ori_fazer_2", "Retornar se febre por mais de 3 dias"),
    ori("ori_fazer_3", "Hidratar com 2 litros de água por dia"), // duplicata exata
    ori("ori_fazer_4", "Hidratar com 3 litros de água por dia"), // o dígito muda o conteúdo
    { novo: { id: "ori_evitar_1", n: "Não fazer", pos: "Não usar antibiótico sem indicação" } },
    { novo: { id: "ori_evitar_2", n: "Não fazer", pos: "Não usar antibiótico sem indicação" } }, // duplicata
  ], new Map());
  assert.equal(r.itens.length, 4);
  const textos = r.itens.map((i) => i.novo.pos);
  assert.ok(textos.includes("Hidratar com 2 litros de água por dia"));
  assert.ok(textos.includes("Hidratar com 3 litros de água por dia"));
  assert.ok(textos.includes("Retornar se febre por mais de 3 dias"));
  assert.ok(textos.includes("Não usar antibiótico sem indicação"));

  // fármaco novo: dedup por molécula continua, mesmo com pos diferente
  const r2 = dedupClasse([
    { linha: 1, novo: { id: "n1", n: "Dexametasona", pos: "8 mg VO 1x/dia" } },
    { novo: { id: "n2", n: "dexametasona", pos: "4 mg VO 1x/dia" } },
  ], new Map());
  assert.equal(r2.itens.length, 1);

  // wired substitui novo da mesma molécula (swap) — comportamento inalterado
  const r3 = dedupClasse([
    { novo: { id: "n1", n: "Dexametasona elixir", pos: "x" } },
    { base: "leg_dexa", linha: 1 },
  ], new Map([["leg_dexa", "Dexametasona elixir"]]));
  assert.equal(r3.itens.length, 1);
  assert.ok(r3.itens[0].base);
});

test("gotas ↔ jato não se pareiam; contagem de dose não declara forma", () => {
  // pareamento errado vivo na auditoria: "ipratrópio spray" recebia a base de GOTAS
  assert.equal(amb("ipratrópio spray 20 mcg"), null);
  // frasco-gota É a solução de nebulização (apresentação brasileira)
  assert.equal(amb("ipratrópio solução para nebulização 0,25 mg/mL"), "leg_brometo_de_ipratropio_gotas");
  assert.equal(amb("ipratrópio"), "leg_brometo_de_ipratropio_gotas");
  // salbutamol para nebulização pula os aerossóis (conflito) e casa no frasco-gota
  assert.equal(amb("salbutamol solução para nebulização 5 mg/mL"), "leg_salbutamol_gotas");
  // colírio NÃO casa no comprimido: mesma chave, apresentações diferentes
  assert.notEqual(amb("ciprofloxacino 0,3% colírio"), "ciprofloxacino");
  // frasco nasal declara spray_nasal, nunca jato — e nebulização não vira combo
  assert.deepEqual([...(formasEm("Budesonida (spray nasal)").forma || [])].sort(), ["spray_nasal"]);
  assert.equal(amb("budesonida suspensão para nebulização"), null);
  // "2 gotas", "mcg/jato", "por jato" contam dose, não forma
  assert.equal(formasEm("instilar 2 gotas no olho").forma, undefined);
  assert.equal(formasEm("64 mcg/jato").forma, undefined);
  assert.equal(formasEm("100 mcg por jato").forma, undefined);
  // aerossol é jato — item de nebulização conflita com base de aerossol
  assert.ok(formasEm("salbutamol aerossol 100 mcg").forma.has("jato"));
});

test("identidade de molécula via origemAgente (V14 estendido)", () => {
  const amoxclav = motor.D.drugs["amoxclav"];
  const amox = motor.D.drugs["amoxicilina"];
  const diclo = motor.D.drugs["diclofenaco"];
  assert.ok(amoxclav && amox && diclo, "bases amoxclav/amoxicilina/diclofenaco devem existir");
  assert.equal(identidadeOk("amoxicilina-clavulanato", amoxclav), null);
  assert.match(identidadeOk("amoxicilina-clavulanato", amox), /clavulanato/);
  // SINONIMOS é mapeamento curado: confiança, nunca falso positivo
  assert.equal(identidadeOk("epinefrina", { n: "Qualquer outra droga" }), null);
  // sais não mudam a molécula
  assert.equal(identidadeOk("diclofenaco potássico", diclo), null);
  // princípio estranho na base → erro
  assert.match(identidadeOk("ibuprofeno", diclo), /ibuprofeno/);
});
