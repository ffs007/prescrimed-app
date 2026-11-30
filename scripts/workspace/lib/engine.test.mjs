// Guardas do casamento agente → droga-base (auditoria 2026-11-30, Onda 1 / Fatia 1).
// Os casos de regressão reproduzem trocas de princípio/forma confirmadas em produção.
// Rodar: npm run test:pipeline
import { test } from "node:test";
import assert from "node:assert/strict";
import { carregarMotor, resolverAmbulatorial, resolverHospitalar } from "./engine.mjs";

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

/* ---------- Fatia 3 (próxima onda) — defeitos documentados, ainda não corrigidos ---------- */

test("Fatia 3: via dupla 'VO ou IV' deve gerar item ambulatorial E hospitalar", { todo: true }, () => {});
test("Fatia 3: dedup de orientações deve ser por texto, não por nome", { todo: true }, () => {});
test("Fatia 3: jaNaClasse deve diferenciar forma farmacêutica (spray vs nebulização)", { todo: true }, () => {});
