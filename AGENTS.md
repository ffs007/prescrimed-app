<!-- POLÍTICA DE EDIÇÃO — DECISÃO DO PROPRIETÁRIO (Dr. Felipe, 04/11/2026)
Todas as restrições de edição abaixo estão SUSPENSAS por decisão explícita do proprietário:
editar diretamente qualquer arquivo (inclusive os do protótipo em public/prototype/) é permitido.
As regras de "byte-idêntico" / "apenas scripts aditivos" valem apenas como histórico da arquitetura.
Restrições futuras serão criadas exclusivamente pelo proprietário.
-->

# PrescriMed — Guia Operacional para Agentes (atualizado 01/12/2026)

## 1. Identidade do Produto (Regras Inegociáveis)

- PrescriMed é uma ferramenta de **Pronto-Socorro / Plantão rápido**: velocidade, segurança clínica e impressão limpa. Qualquer feature nova precisa defender essas três — se adiciona cliques ao fluxo do plantão, precisa justificar.
- **PS ≠ Enfermaria**: a Prescrição Hospitalar abre por padrão em **Sala de Medicação (PS)** (`lovable-medroom.js` — oculta Dieta/Hidratação/Cuidados, tem "Reavaliar após medicação" e gera PDF `SALA_MED_PS_`); Enfermaria é opt-in. Why: a interface do plantão de PS não deve ter conteúdo de internação por padrão.
- **Exame Interno ≠ APAC**: Exames abrem por padrão em **"Pedido na unidade (PS)"** (`lovable-examrequest.js`) sem APAC e sem CID obrigatório; APAC/Regulação é opt-in (1 clique) e `needNome()` é obrigatório em exames. Why: o pedido de exame do PS é um documento simples; APAC é fluxo de regulação.
- **Nunca ocultar base curada**: antimicrobianos abrem por padrão (`ABX_RE` em `public/prototype/app.js` — 19 famílias auditáveis), a hierarquia é visível (`linha` no bundle; selos "1ª linha"/"Alternativa" em `lovable-rxmodal.js`) e o kit respeita `semPreset` (`lovable-rxmodal.js` pula classes sem preset). Why: o médico precisa ver as 1ª linha E as alternativas; esconder alternativas foi bug histórico (Fatia 9).
- **Ilustrações do Box**: o front tenta `/assets/procedimentos/box-NN.webp` mesmo sem o JSON declarar `ilustracao`; fallback `onerror` → SVG de `PSX_PROC_IMAGES` (nunca imagem quebrada); clique abre lightbox (Esc/Fechar). Why: os `.webp` finais entram em lotes futuros — a UI tem que estar pronta antes.

## 2. Mapa Real da Arquitetura (conferido contra public/prototype/index.html)

- **Motor**: `public/prototype/app.js` (estado `C`, `PROTO_DB`/`HOSP_DB`, geradores de PDF) + motor base `engine.js`. **Shell React**: `src/pages/PrototypePage.tsx` serve o protótipo em iframe na rota `/app`.
- **Fonte da verdade da ordem de carregamento**: `public/prototype/index.html` (a ordem é semântica: PDF engines antes de app.js; extensões aditivas depois). Extensões-chave, por função:
  - **Portões de PDF** (na ordem em que decidem): `lovable-safety.js` (capture listener no document; lê ESTADO, ver §4) → `lovable-identity.js` (envolve `window.jspdf.jsPDF`; a4 exige `sol.nome`+`conselho` do `psx.cfg`) → `needNome()`/`hospItems.erros` (app.js) → `lovable-documents.js` ("Revisei este documento" antes de Baixar) → `lovable-quickprint.js` (Enter no nome / botão Imprimir passa por TODOS os portões e só no fluxo rápido aplica autoPrint).
  - **Modos de documento**: `lovable-examrequest.js` (Pedido Interno PS ↔ APAC opt-in), `lovable-medroom.js` (Sala de Medicação PS ↔ Enfermaria; reset via `PSX_MEDROOM.reset()`).
  - **Prescrição**: `lovable-rxunified.js`/`lovable-rxmodal.js` (hierarquia, kit, selos de papel), `lovable-templates.js`/`lovable-protocols.js` (3 camadas pessoal/equipe/institucional via `prot_*`), `lovable-flowchart.js`, `lovable-protassist.js` (IA só gera rascunho no `PSX_PROT.edit`).
  - **Box de Emergência**: `lovable-emergency-box.js` (`window.PSX_BOX.open("proc")` abre a aba Procedimentos), `procedures-data.js` + `procedures-images.js` + `lovable-procedures.js` (24 procedimentos curados, webp + fallback SVG + lightbox).
  - **Higiene entre atendimentos**: `lovable-casehygiene.js` (troca de condição limpa rx/ctrl/hosp/lab/comp/anam/ef/enc/transf/evol/scores e chama `PSX_MEDROOM.reset()`), `lovable-emghygiene.js` (Modo Emergência idem).
  - **Cockpit e layout**: `lovable-redesign.js` (identidade visual + cockpit 3 colunas), `lovable-cockpit.js` (tela "uma tela, uma decisão"; dock do `#modal` no `#ckSlot`), `lovable-polish.js` (alturas/sincronia de rodapés).
  - `lovable-analytics.js` (emissão → `safety_events`), `lovable-stamp.js` (carimbo), `lovable-theme.js`.
- **Obsoleto**: `lovable-layout.js` **não é carregado** (substituído por `lovable-cockpit.js`, 17/11/2026) — não cite como ativo e não o estenda.
- **Configuração**: `psx.cfg` (localStorage) é espelhado a `profiles.psx_cfg` pelo `PrototypePage.tsx`; `psx.docstyle`/`psx.custom` → `psx_docstyle`/`psx_custom`. Why: configuração segue o médico entre dispositivos.
- **Trial e quota de IA**: enforcement é server-side (`profiles.trial_ends_at`, `fn_consumir_ia` via `_shared/quota.ts` em toda edge function de IA); o gate `RequireAccess` só espelha. Why: gate de front é bypassável.
- **Onboarding**: `src/pages/TutorialPage.tsx` (tour 9 passos, certificado CME com QR) — treinamento no shell, sem tocar o protótipo.

## 3. Pipeline de Conteúdo e Gates (Onda 1 + Fatia 5)

- **Fluxo**: `default-workspace/sindromes/*.json` → `scripts/workspace/import.mjs` (POR_PAPEL/ROTULO_PAPEL; papel fino ainda não recuperado no import) → `content/condicoes/*.json` (**235 condições: 149 `ws-*` com CID-10 aplicado + 86 legadas `leg_*`**) → `scripts/workspace/finish.mjs` → `scripts/content/build.mjs` (gates V1–V15) → `public/prototype/curated-data.js` + `DIGEST-CURADORIA.md`.
- **Procedimentos**: `default-workspace/procedimentos/BOX-*.json` (schema `_schema.json`, campo opcional `ilustracao`) → `scripts/workspace/build-procedures.mjs` → `public/prototype/procedures-data.js` (`ilus` só entra quando o JSON declara; sem `ilustracao` o gerado permanece byte-idêntico). `public/assets/procedimentos/` é o diretório padrão dos `.webp` (glob do precache já inclui `webp` no `vite.config.ts`).
- **Gates V1–V15** (todos em `scripts/content/build.mjs`): estrutura/obrigatórios (V1–V4), posologia herdada/incompleta (V5), Orientações (V6), doses estruturadas (V7), pediatria (V8), conteúdo geral (V9–V10), colisão de id/molécula (V11–V12), **controlados Portaria SVS/MS 344/98 com notificação/2 vias (V13)**, **identidade forma×droga via `origemAgente` (V14)**, **via dupla precisa existir nas DUAS camadas ambulatorial+hospitalar (V15)**. `errors` bloqueiam o build; avisos alimentam a revisão clínica.
- **Trava anti-duplicata**: emissores idênticos viram `sharedId` (key inclui `d.linha` desde a Fatia 9 — bases com linha divergente entre condições continuam distintas).
- **CID-10**: as 149 `ws-*` carregam `cid: [[código, descrição]]` (formato legado); chips de CID no cabeçalho da condição, exames pré-preenchem CID, APAC/Pedido Interno saem com CID da entrada. Ferramentas reutilizáveis: `scripts/content/gera-cids-ws.mjs` (mapa auditável) + `aplica-cids-ws.mjs` (aplicador idempotente).
- **Modos do validador**: `node scripts/content/build.mjs --check` (valida sem gravar) · `--revisao` (grava `reports/curadoria/REVISAO-GATE.{json,csv}`).

## 4. Protocolo de Segurança e Testes (obrigatório para todo PR)

- **Portões leem ESTADO, nunca DOM**: `C.hosp.sel`, `C.rx`, `C.lab.sel`, `C.comp.sel` (imagens resolvem código→nome via `window.SIGTAP_IMG`). Why: DOM muda com redesign/cockpit; estado é o contrato estável.
- **`npm test` (Vitest) cobre apenas `src/**` — NÃO prova nada no protótipo.** Não alegue validação do protótipo com `npm test`.
- Mudança em `scripts/` → rodar `npm run test:pipeline` (28 specs) + `node scripts/content/build.mjs --check` (**0 errors** obrigatório).
- Mudança em `public/prototype/` → rodar `npx playwright test` (config dedica a **porta 8093** com `--strictPort`; `serviceWorkers:"block"`; `--workers=1` se houver flake de `page.reload` ERR_ABORTED) + `npm run build`. No Windows, se o esbuild travar em `%TEMP%`, usar TEMP local e removê-lo após o build.
- Padrões de e2e já sangrados (não redescubra): HTML do disco via `route+fulfill` removendo a guarda de shell; `medicoCadastrado(page)` via `addInitScript` do `psx.cfg` (sem CRM o portão de identidade bloqueia TODO PDF e o `warn()` clica `#btnCfg`); re-render do cockpit agendado em 600 ms (esperar 900 ms); status ok/err é stale-able — prefira timestamps/poll; interações dentro do dock `#ckSlot` por eventos reais do elemento.

## 5. Higiene do Repositório

- Sempre trabalhar em branch isolada (`feat/*`, `fix/*`, `docs/*`, `chore/*`) a partir de `main`, com commits atômicos.
- **Proibido** criar cópias/exports do projeto, dumps de banco ou pastas extras de agentes dentro da raiz do repositório (ex.: `MINHASRECEITAS-SITE-EXEMPLO/`, `.tmp-*/` fora de vida útil — criar fora do repo ou remover após uso).
- Gerados (`curated-data.js`, `procedures-data.js`, `DIGEST-CURADORIA.md`) vêm de pipeline — nunca editar a mão.

## Regras estabelecidas (bullets operacionais — mantidos do guia anterior)

- The authenticated app at /app is the PrescriMed clinical artifact served from public/prototype/ in an iframe; its AI bridge remains compatible with the existing backend function. Why: the artifact is the source of truth for the clinical engine and PDFs.
- Enhancements to the prototype are extra scripts loaded after app.js that hook the DOM additively (MutationObserver, injeta UI própria, expõe API em `window.PSX_*`). Why: keep the upstream artifact replaceable.
- Clinical protocols in three layers (pessoal/equipe/institucional) live in public/prototype/lovable-protocols.js (loaded after lovable-templates.js) via __psxBridge.prot → prot_* tables; access by fn_prot_nivel RLS, approvals/refusal rules enforced by triggers; institutional base copied once from PROTO_DB.protocols; applying reuses PSX_TPL.applyTemplate({track:false}). Why: one governed protocol layer over the unmodified prototype engine.
- PubMed/revision alerts come from the prot-pubmed edge function run daily by pg_cron in bounded batches with a lock in prot_job_state; it only creates prot_alertas, never edits protocols. Why: keep humans in charge of clinical changes.
- AI protocol structuring assistant lives in public/prototype/lovable-protassist.js (after lovable-protocols.js); it reuses the existing AI bridge (claude.use('sample').json) and only produces drafts opened in PSX_PROT.edit, so governance/versioning stays in the protocol layer. Why: AI assists, never saves clinical content without physician review.
- Decision flowchart rendering/export (SVG, 2x PNG, clipboard) lives in public/prototype/lovable-flowchart.js (window.PSX_FLOW, before lovable-protocols.js), drawing only existing fluxo.nodes. Why: one shared renderer for protocol viewer and AI assistant without new clinical content.
- Institution directory access is checked by fn_prot_pode_ver_instancia using protocol ownership/team membership; team directories use fn_prot_papel and planned blocks use fn_curadoria_pode_editar. Why: enforce directory restrictions server-side using existing governance relationships without changing clinical data.
- Clinical restriction staging and test catalogs use fn_curadoria_pode_editar for reads; alert updates require the same fn_prot_nivel authority on old and new rows. Why: keep preparation data within governance and prevent moving alerts to unauthorized protocols.
- Prescriber analytics live in src/pages/InteligenciaPage.tsx reading safety_events (emissao_documento logged by public/prototype/lovable-analytics.js); peer comparison only via fn_pi_pares with min 5 users. Why: anonymous, auditable, no prototype edits.
- PDF doctor stamp is drawn by public/prototype/lovable-stamp.js (wraps jsPDF, detects signature line + centered name below); data mirrored psx.stamp <-> profiles.stamp_config. Why: no edits to PDF generators.
- Layout polish for extension-injected UI lives in public/prototype/lovable-polish.js; it syncs .rxm-bar bottom to the real #mFoot height per open modal and dims/positions dialog backdrops. Why: additive modules change footer height and fixed offsets collide.

---

Devedores conhecidos (não iniciar sem ordem do proprietário): papel fino (alternativa/condicional/resgate) perdido no import (exige reimport com POR_PAPEL completo, não edit de UI); portões para "Baixar PDF"/"Copiar texto"; spec e2e próprio da Sala de Medicação; extensão do Enter do quickprint ao Modo Emergência.
