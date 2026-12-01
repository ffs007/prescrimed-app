/* Higiene da fronteira de paciente — Modo Emergência e troca de condição (P0-1, aditivo).

   Furo original (parecer 04/11/2026, mecanismo 3.2): next() de lovable-emergency.js zera
   c.rxAmb/c.rxAmbSel — chaves que NÃO existem no modelo real — e persiste psx.case AINDA
   SUJO: c.rx.itens, c.ctrl.itens, c.hosp.sel, escores e anamnose do paciente anterior
   sobrevivem no localStorage. O watchdog lovable-casehygiene.js limpa a MEMÓRIA quando
   C.proto muda, mas não re-persiste: um reload devolve a receita do paciente anterior.

   Este script fecha o buraco sem tocar no protótipo:
   1. FRONTEIRA DO MODO EMERGÊNCIA (síncrona, dentro do mesmo evento): psx.emerg.t0 só é
      escrito por open() e next() (lovable-emergency.js:88 e :240). next() reescreve t0 E
      psx.case na mesma interação; open() reescreve só o t0 (o caso é persistido depois,
      pelo timer de 5 s); cancelar o confirm não reescreve nada. Então: na fase CAPTURA
      em window fotografamos t0+caso antes dos handlers do módulo; na fase BOLHA comparamos
      — t0 E caso mudados no mesmo evento = next() = fronteira de paciente → zerar os
      artefatos clínicos reais e RE-PERSISTIR o caso já limpo, sem janela de estado sujo
      no localStorage. Cancelar o confirm preserva o paciente anterior (nada é limpo).
   2. TROCA DE CONDIÇÃO (qualquer fluxo): quando C.proto muda, o casehygiene já zerou a
      memória; este poll só RE-PERSISTE o estado pós-limpeza, alinhando o localStorage à
      memória (sem ele, um reload ressuscitava os itens gravados antes da troca). A
      memória continua sob autoridade do casehygiene — este poll nunca zera nada. */
(function () {
  "use strict";
  var T0 = "psx.emerg.t0", CASE = "psx.case";

  function C() { try { return (window.PSAPP && window.PSAPP.test && window.PSAPP.test.C()) || null; } catch (_) { return null; } }
  function rd(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function persist(c) { try { localStorage.setItem(CASE, JSON.stringify(Object.assign({}, c, { docs: [] }))); } catch (_) {} }
  function limpaScores() { try { window.PSAPP.pr.setScore("__psx_sync", null); } catch (_) {} }

  function sujo(c) {
    try {
      return !!((c.rx && c.rx.itens && c.rx.itens.length) ||
        (c.rxSel && Object.keys(c.rxSel).length) ||
        (c.ctrl && c.ctrl.itens && c.ctrl.itens.length) ||
        (c.hosp && ((c.hosp.sel && Object.keys(c.hosp.sel).length) || (c.hosp.hid && c.hosp.hid.length))) ||
        (c.lab && c.lab.sel && Object.keys(c.lab.sel).length) ||
        (c.comp && c.comp.sel && Object.keys(c.comp.sel).length) ||
        (c.scores && Object.keys(c.scores).length) ||
        (c.anam && (c.anam.final || c.anam.edited)) ||
        (c.ef && (c.ef.final || c.ef.edited)) ||
        (c.evol && c.evol.final));
    } catch (_) { return false; }
  }

  /* Fronteira de paciente: mesmos campos/valores do blank() do lovable-casehygiene.js —
     zera os artefatos clínicos; dados do paciente e preferências ficam por conta do
     próprio next() do módulo (que já limpa c.pac e c.proto). */
  function zerar(c) {
    c.hosp = { init: {}, dieta: "", dietaTxt: "", hid: [], sel: {}, cuid: {}, extra: [], obs: "", allCls: false, open: {} };
    c.rx = { itens: [], duasVias: false, naoUsar: "", visto: "", cuidados: "", alarme: "", retorno: "" };
    c.ctrl = { itens: [], end: "", cpf: "", semCpf: false };
    c.lab = { sel: {}, cid: "", desc: "", obs: "" };
    c.comp = { sel: {}, cid: "", desc: "", obs: "", separar: true };
    c.anam = { qp: "", tempo: "", chips: {}, fields: {}, ant: {}, meds: "", notas: "", final: "", edited: false };
    c.ef = { sv: {}, sel: {}, notas: "", final: "", edited: false };
    c.enc = { esp: "", prio: "Eletiva", motivo: "", pergunta: "", final: "", edited: false };
    c.transf = { destino: "", recurso: "", regulacao: "", regulador: "", hora: "", transporte: "USA (suporte avançado)", acomp: "", disp: "Acesso venoso periférico", cond: "Estável", final: "", edited: false };
    c.evol = { final: "", resumo: "" };
    c.rxSel = {}; c.rxOpen = {}; c.scores = {}; c.docs = [];
    try { window.PSX_MEDROOM && PSX_MEDROOM.reset(); } catch (_) {} // Fatia 8: fronteira de paciente devolve o hospitalar ao padrão Sala de Medicação (PS)
  }
  function fronteira(c) { zerar(c); try { window.PSX_BOUNDARY && window.PSX_BOUNDARY.reset(); } catch (_) {} }

  /* 1. Fronteira do Modo Emergência — par captura→bolha dentro do MESMO evento.
        Captura em window roda antes de qualquer handler (inclusive os do módulo, que
        escutam em document); bolha em window roda depois — confirm() do módulo é
        síncrono, não há yield entre as fases. */
  var pre = null;
  function antes() { pre = { t0: rd(T0), caso: rd(CASE) }; }
  function depois() {
    var c = C();
    if (!pre || !c) { pre = null; return; }
    var t0 = rd(T0), caso = rd(CASE);
    if (t0 !== null && t0 !== pre.t0 && caso !== pre.caso && sujo(c)) {
      fronteira(c);  // chaves REAIS: rx/ctrl/hosp/lab/comp/anam/ef/enc/transf/evol/scores
      limpaScores();
      persist(c);    // fecha o furo: psx.case re-persistido LIMPO, não o sujo de next()
    }
    pre = null;
  }
  ["pointerdown", "click", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, antes, true);
    window.addEventListener(ev, depois, false);
  });

  /* 2. Troca de condição — zera os artefatos clínicos e persiste o caso limpo.
        NECESSÁRIO (não só persistência): o watchdog lovable-casehygiene.js tem um
        ramo morto — `if (prev == null) { prev = C.proto; return; }` absorve a
        PRIMEIRA transição (null→X) sem limpar: sessão nova + caso sujo restaurado +
        escolher condição = a receita anterior atravessava. Este poll cobre TODAS as
        transições (idempotente com o casehygiene nas que ele acerta: ele roda antes
        no mesmo ciclo de 250 ms, este zera de novo — no-op — e persiste). Abas em
        segundo plano têm timers estrangulados — foco/visibilidade reconciliam. */
  var prevProto = null;
  try { var c0 = C(); prevProto = c0 ? c0.proto : null; } catch (_) {}
  function tickProto() {
    var c = C(); if (!c) return;
    if (c.proto === prevProto) return;
    prevProto = c.proto;
    zerar(c);
    limpaScores();
    persist(c);
  }
  setInterval(tickProto, 250);
  window.addEventListener("focus", tickProto);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tickProto(); });
})();