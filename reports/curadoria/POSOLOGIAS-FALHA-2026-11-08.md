# Relatório de assinatura — 53 posologias com dose não-estruturada ("falha")

**Data:** 2026-11-08 · **Fonte:** content/condicoes/*.json · **Extração:** scripts/workspace/relatorio-falhas.mjs

## O que significa "falha" aqui

O importador (scripts/workspace/import.mjs → lib/dose.mjs) converte cada posologia em **dose
estruturada** (valor + unidade + frequência, calculável por peso). Quando não acha valor
numérico com unidade, marca dose.status="falha". **O motor NÃO calcula errado**: o item cai
como texto pronto (como o legado), sem cálculo. O risco real é outro: sem estrutura, não há
cálculo automático de dose pediátrica por kg nem trava de dose máxima.

Todas as 53 têm o mesmo motivo: "sem valor numérico com unidade". A maioria é
**não-numérica por natureza** (tópica, curativo, ampolas por gravidade) — texto clínico correto
que o parser não deve forçar a número.

## Resumo

| Onda | Escopo | Qtde | Ação do médico |
|---|---|---|---|
| **1** | Hospitalar/EV (soros, eletrólitos, antibióticos) | 16 | Conferir o texto de cada posologia e assinar |
| **2** | Ambulatorial de emergência (insulina, toxina, antídotos) | 9 | Conferir texto e assinar |
| **3** | Tópicas, curativos e dispositivos | 28 | Decisão única em lote (não calculável por natureza) |

## Onda 1 — Hospitalar/EV (assinatura individual, 16)

> Doses de PS/sala vermelha. As ⚖️ são dose-por-peso: sem estrutura, o motor não calcula por kg
(pediatria) nem trava teto de dose.

- **Soro antiescorpiônico** (Soro antiveneno) — Picada de inseto / reação local
  `2 a 4 ampolas no quadro moderado; 4 a 6 ampolas no quadro grave. Via IV. Dose única. 30 a 60 minutos, com ritmo inicial lento nos primeiros 10 minutos.`
- **Cloreto de potássio** (Eletrólito) — Estado hiperosmolar · ⚖️ **dose por peso (pediátrico crítico)**
  `20-40 mEq por litro de fluido (20-30 mEq/h se K abaixo de 3,5). Via IV (periférico até 10 mEq/h; central acima). Contínuo junto com o fluido. Até potássio de 4,0 mEq/L e osmolalidade normal. Contínua;`
- **Cloreto de potássio** (Eletrólito) — Hiponatremia · ⚖️ **dose por peso (pediátrico crítico)**
  `20-40 mEq por litro de fluido. Via IV (periférico até 10 mEq/h; central acima). Contínuo junto com o fluido. Até potássio de 4,0 mEq/L. Contínua; no máximo 10 mEq/h em veia periférica.`
- **Penicilina cristalina** (Penicilina natural) — Trabalho de parto / ameaça de parto prematuro · ⚖️ **dose por peso (pediátrico crítico)**
  `5 milhões UI no ataque, depois 2,5-3 milhões UI. Via IV. Ataque; manutenção a cada 4 horas até o parto. Até o parto. 30 minutos.`
- **Ocitocina** (Uterotonico) — Trabalho de parto / ameaça de parto prematuro
  `Iniciar 1-2 mUI/min, com aumento de 1-2 mUI/min. Via IV. Infusão contínua, com reajuste a cada 30 minutos. Até o parto. Infusão contínua, titulada a cada 30 minutos.`
- **Cloreto de potássio** (Eletrólito) — Hiperêmese gravídica · ⚖️ **dose por peso (pediátrico crítico)**
  `20 a 40 mEq. Via IV. Adicionado ao soro de 24 horas, conforme potássio sérico. Até normalização do potássio. Infusão contínua; máximo 10 mEq/h em veia periférica.`
- **Bicarbonato de sódio 8,4%** (Alcalinizante) — Primeiro episódio convulsivo · ⚖️ **dose por peso (pediátrico crítico)**
  `1 a 2 mEq/kg. Via IV. Bolus único; repetir conforme eletrocardiograma e pH. Até estreitar o QRS e estabilizar o pH. 5 a 10 minutos em bolus no QRS alargado.`
- **furosemida_ev** (Diurético de de alça) — Dispneia a esclarecer · ⚖️ **dose por peso (pediátrico crítico)**
  `40 mg, ou 1 a 2 vezes a dose oral em uso prévio de alça; bolus inicial; repetir em 2 a 6 h conforme diurese; até compensar a congestão; max. individualizada, até 600 mg/dia; dobrar a dose se a diurese`
- **Gluconato de cálcio 10%** (Antídoto injetavel cálcio) — Queimadura química · ⚖️ **dose por peso (pediátrico crítico)**
  `Infiltração perilesional de 0,5 mL por cm² de pele atingida, até 10 mL por sessão; via intravenosa 1 a 2 g se hipocalcemia sintomática ou arritmia. Via infiltração perilesional ou IV. Dose única por s`
- **gentamicina** (Aminoglicosídeo) — Fratura de membro · ⚖️ **dose por peso (pediátrico crítico)**
  `5 mg/kg; 1x/dia; 3 a 5 dias; max. 5 mg/kg/dia, até 400 mg por dia`
- **gentamicina** (Aminoglicosídeo) — Amputação traumática · ⚖️ **dose por peso (pediátrico crítico)**
  `5 mg/kg; 1x/dia; 3 a 5 dias; max. 5 mg/kg/dia, até 400 mg por dia`
- **Soro antiescorpiônico (SAEsc)** (Soro antiveneno) — Picada de animal peçonhento
  `3 ampolas no moderado e 5 ampolas no grave. Via IV. Dose única; repetir 1 a 2 ampolas se as manifestações persistirem após 1 a 2 horas. Dose única por episódio. 15 a 30 minutos, com profissional à bei`
- **Soro antibotrópico (SAB)** (Soro antiveneno) — Picada de animal peçonhento
  `2 ampolas no leve, 4 no moderado e 6 no grave. Via IV. Dose única; 1 a 2 ampolas adicionais se a coagulopatia persistir após 6 a 12 horas. Dose única por episódio. 30 minutos, com vigilância contínua `
- **Soro anticrotálico (SAC)** (Soro antiveneno) — Picada de animal peçonhento
  `5 ampolas no leve e no moderado, 10 ampolas no grave. Via IV. Dose única. Dose única por episódio. 30 minutos.`
- **Soro antielapídico (SAE)** (Soro antiveneno) — Picada de animal peçonhento
  `5 ampolas. Via IV. Dose única; repetir conforme progressão da paralisia. Dose única por episódio. 30 minutos.`
- **Bicarbonato de sódio 8,4%** (Alcalinizante) — Injúria renal aguda · ⚖️ **dose por peso (pediátrico crítico)**
  `1 a 2 mEq/kg. Via IV. Dose inicial; repetir conforme gasometria. Até pH igual ou acima de 7,25. 30 a 60 minutos; nunca em bolus.`

## Onda 2 — Ambulatorial de emergência (9)

- **Insulina NPH** (Insulina basal) — Hiperglicemia assintomática
  `0,1 a 0,2 U/kg ao deitar. Via SC. 1x/dia ao deitar ou 2x/dia (antes do café e ao deitar). Contínuo.`
- **Insulina glargina** (Insulina basal) — Hiperglicemia assintomática
  `10 U/dia ou 0,1 a 0,2 U/kg/dia ao deitar. Via SC. 1x/dia no mesmo horário. Contínuo.`
- **Toxina botulínica A (onabotulinumtoxinA)** (Toxina botulinica) — Incontinência urinária
  `100 U. Via intravesical, por cistoscopia. A cada 3 a 6 meses, com intervalo mínimo de 12 semanas. Efeito de 6 a 9 meses.`
- **Capsaicina tópica 0,075%** (Agonista trpv1) — Náuseas e vômitos inespecíficos
  `1-2 cm de creme. Via tópica. 8/8 h. Até 48 h.`
- **Polietilenoglicol 3350 com eletrólitos** (Preparo intestinal) — Sangramento digestivo baixo suspeito
  `4 L. Via VO ou sonda nasogástrica. Dose fracionada: 2 L na véspera e 2 L 4 a 6 h antes do exame. Até a saída de líquido claro. 250 mL a cada 15 minutos, por via oral ou sonda.`
- **Toxina botulínica tipo A (onabotulínica)** (Toxina botulinica) — Dor miofascial
  `10 a 25 unidades por ponto-gatilho. Via intramuscular, guiada por ultrassonografia ou eletromiografia. Sessão única; reavaliar em 12 semanas. Efeito de 3 a 4 meses.`
- **Nitrato de prata 75%** (Cauterizante) — Epistaxe posterior
  `1 aplicação de 5 a 10 s em um único ponto. Via tópica nasal. Dose única; repetir no máximo uma vez na mesma consulta. 1 sessão.`
- **penicilina_benzatina** (Antibiótico) — Uveíte · ⚖️ **dose por peso (pediátrico crítico)**
  `2,4 milhões de UI. Via IM. Dose única. Dose única; sífilis ocular exige esquema endovenoso de 10 a 14 dias.`
- **Gluconato de cálcio gel 2,5%** (Antídoto tópico cálcio) — Queimadura química · ⚖️ **dose por peso (pediátrico crítico)**
  `Massagem de 15 minutos em toda a área atingida, repetida a cada 4 horas. Via tópica. A cada 4 h, ou a cada 15 a 20 minutos até a dor ceder. Até 24 a 48 horas, conforme a dor.`

## Onda 3 — Tópicas, curativos e dispositivos (28)

Decisão clínica única: **posologia não-numérica por natureza** (camada fina, aplicação, troca de
curativo, cm de pomada ocular) — o texto É a dose; estruturar em mg/kg seria erro. Assinar em lote:

- hidrocortisona_cr — Reação alérgica a medicamento · `Camada fina sobre a área afetada. Via tópica. 2x/dia. 7 a 10 dias.`
- mupirocina — Abscesso cutâneo · `Uma aplicação em cada narina. Via intranasal. 2x/dia. 5 dias.`
- hidrocortisona_cr — Erupção cutânea aguda (exantema) · `Camada fina sobre a área afetada. Via tópica. 2x/dia. 7 a 10 dias.`
- Hidrofibra com prata iônica — Ferida cutânea crônica · `Aplicar uma camada sobre o leito, cobrindo toda a superfície. Via tópica. Troca a cada 3 a`
- Colagenase 0,6 U/g — Ferida cutânea crônica · `Camada fina de 2 mm sobre o tecido desvitalizado. Via tópica. 1 vez ao dia. Até a limpeza `
- sulfadiazina_prata — Ferida cutânea crônica · `Camada de 3 a 5 mm. Via tópica. 1 a 2 vezes ao dia. Máximo 2 semanas.`
- Hidrogel amorfo — Ferida cutânea crônica · `Preencher até dois terços da cavidade. Via tópica. Troca a cada 1 a 3 dias. Até a hidrataç`
- mupirocina — Ferida cutânea crônica · `Camada fina sobre o leito. Via tópica. 2 a 3 vezes ao dia. 5 a 10 dias.`
- metronidazol — Ferida cutânea crônica · `Camada fina sobre o leito. Via tópica. 1 a 2 vezes ao dia. Enquanto houver odor.`
- sulfadiazina_prata — Queimadura superficial · `Camada de 3 a 5 mm sobre todo o leito. Via tópica. 1 a 2 vezes ao dia. Até a reepitelizaçã`
- Filme de poliuretano transparente — Queimadura superficial · `Cobrir a lesão com margem de 2 cm de pele sã. Via tópica. Troca a cada 3 a 5 dias. Até a r`
- Hidrogel amorfo — Queimadura superficial · `Camada de 3 a 5 mm sobre o leito. Via tópica. Troca a cada 24 a 48 horas. Até a reepiteliz`
- Mometasona furoato creme 0,1% — Picada de inseto / reação local · `Camada fina sobre a lesão. Via tópica. 1x/dia. 5 a 7 dias, no máximo 2 semanas.`
- aciclovir — Herpes simples · `Camada fina sobre a lesão. Via tópica. 5 vezes ao dia. 5 a 10 dias, até a crosta secar.`
- Hidrocoloide (placa) — Úlcera por pressão · `Aplicar placa recortada 2 cm além da borda da lesão. Via tópica. Troca a cada 3 a 7 dias, `
- Espuma de poliuretano — Úlcera por pressão · `Aplicar uma camada cobrindo o leito e 2 cm além da borda. Via tópica. Troca a cada 3 a 7 d`
- Colagenase 0,6 U/g — Úlcera por pressão · `Camada fina de 2 mm sobre o tecido desvitalizado. Via tópica. 1x/dia. Até a limpeza do lei`
- sulfadiazina_prata — Úlcera por pressão · `Camada de 3 a 5 mm. Via tópica. 1 a 2x/dia. Máximo 2 semanas.`
- Alginato de cálcio — Úlcera por pressão · `Preencher a cavidade sem compactar. Via tópica. Troca a cada 1 a 3 dias, conforme o exsuda`
- Hidrogel amorfo — Úlcera por pressão · `Preencher até dois terços da cavidade. Via tópica. Troca a cada 1 a 3 dias. Até a hidrataç`
- oxido_zinco — Úlcera por pressão · `Camada fina sobre pele íntegra perilesional. Via tópica. Após cada episódio de incontinênc`
- aciclovir — Ceratite · `Aproximadamente 1 cm de pomada. Via ocular. 5x/dia. 7 a 10 dias, ou até a reepitelização c`
- tobramicina_col — Hordéolo / calázio · `1 cm de pomada. Via ocular. 3 a 4x/dia; obrigatória ao deitar. 7 a 10 dias.`
- clorexidina_bucal — Ferimento cortante / sutura · `Aplicação em toda a pele peri-ferida, em raio de 10 cm. Via tópica. Dose única antes do pr`
- Polivinilpirrolidona-iodo 10% — Ferimento cortante / sutura · `Aplicação única na pele peri-ferida. Via tópica. Dose única antes do procedimento. Não se `
- Cianoacrilato de octila — Ferimento cortante / sutura · `1 a 2 camadas finas sobre a ferida. Via tópica. Dose única por ferida. A película se despr`
- Clorexidina degermante 2% — Queimadura química · `Aplicação em raio de 10 cm ao redor da lesão. Via tópica. A cada troca de curativo. Enquan`
- clorexidina_bucal — Hematoma subungueal · `Aplicação em toda a superfície ungueal e pele periungueal. Via tópica. Dose única antes do`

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

> **CORRIGIDO em 10/11/2026** — causa-raiz: o regex de faixa `([\d.,]+)` casava a
> vírgula solta em "…mg/kg/dia, até 400 mg" (m[1]=",") → `num(",")=null` → status
> falha, roubando a dose real que vinha depois. Fix: número exige dígito inicial
> `(\d[\d.,]*)`. **RED→GREEN provado**: gentamicina agora `valor=5, mg/kg, por_kg=true`;
> furosemida `valor=40 mg`. 14/14 testes (12 anteriores + 2 de regressão).
> Próxima execução do import.mjs reestrutura esses itens; reimport seletivo pendente.

## Assinatura

Onda 1: [x] **Dr. Felipe Ferreira da Silva — CRM-DF 34266 | CRM-GO 28469 — 10/11/2026**:
os 16 itens hospitalares conferidos e aprovados um a um ("1-16: ok TODAS").
Pendências técnicas registradas (não de conteúdo): parser mg/kg (CORRIGIDO acima) e
redeploy da smart-input-extract.

Onda 2: [ ] assinada por ______________________ CRM ______ em ____/____/____

Onda 3: [ ] assinada por ______________________ CRM ______ em ____/____/____

---
Após a assinatura: (a) nada muda nos JSON — os textos seguem como estão (o motor já os usa como
texto pronto); (b) tarefa técnica separada: status "nao_calculavel" no schema/import para que
estes itens deixem de contar como "falha" nos próximos relatórios; (c) as ⚖️ da Onda 1 que você
quiser calcular por kg (ex.: gentamicina pediátrica) viram demanda de estruturação — decidir caso
a caso na assinatura.
