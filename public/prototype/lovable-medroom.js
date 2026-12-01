/* Fatia 8 — Sala de Medicação (PS) como PADRÃO da Prescrição Hospitalar, com
   Observação / Enfermaria como opção secundária em 1 clique. Aditivo (mesmo
   padrão do lovable-examrequest.js): não altera cálculo, doses nem portões.
   · Seletor de modo no topo do modal hospitalar: "Sala de Medicação (PS)" é o
     padrão em toda (re)abertura e após troca de paciente/condição;
     "Observação / Enfermaria" traz dieta, hidratação e cuidados de volta.
   · Modo PS: #modal.psx-medroom oculta os blocos Dieta, Hidratação e Cuidados
     (marcados com data-psx-mr) e injeta o checkbox "Reavaliar após medicação"
     no rodapé. O hospItems do app.js consulta este módulo (PSX_MEDROOM.modo /
     .reavaliar) e o PDF ganha título/próprio prefixo de arquivo — os portões
     existentes (needNome, hospItems.erros, gestação, identidade, "Revisei
     este documento") seguem intactos: interceptam o clique ANTES daqui.
   · Alternar modo NÃO toca em C.hosp.sel (medicamentos marcados preservados).
   API: PSX_MEDROOM.modo() → "ps"|"enf" · PSX_MEDROOM.reavaliar() → bool ·
        PSX_MEDROOM.reset() → volta ao padrão PS (chamado pelos hygiene). */
(function () {
  "use strict";
  if (window.PSX_MEDROOM) return;

  var PS = "ps", ENF = "enf";
  var modo = PS;
  var reavaliar = false;
  var lastKey = null; // título da janela aberta — detecta (re)abertura do hospitalar

  var style = document.createElement("style");
  style.textContent = "#modal.psx-medroom [data-psx-mr]{display:none !important}";
  document.head.appendChild(style);

  /* ---------- UI ---------- */
  function criarSeletor() {
    var box = document.createElement("div");
    box.className = "box";
    box.setAttribute("data-psx-medroom", "1");
    box.innerHTML =
      '<h3>Destino da prescrição</h3>' +
      '<div class="chips">' +
      '<button class="chip" type="button" data-modo="ps">Sala de Medicação (PS)</button>' +
      '<button class="chip" type="button" data-modo="enf">Observação / Enfermaria</button>' +
      '</div>' +
      '<small class="note">“Sala de Medicação (PS)” é o padrão: apenas medicações — sem dieta e sem cuidados de enfermagem. “Observação / Enfermaria” traz dieta, hidratação e cuidados de volta à prescrição.</small>';
    box.querySelectorAll("button[data-modo]").forEach(function (b) {
      b.addEventListener("click", function () { set(b.getAttribute("data-modo")); });
    });
    return box;
  }

  function aplicar() {
    var modal = document.getElementById("modal");
    if (modal) modal.classList.toggle("psx-medroom", modo === PS);
    var b = document.getElementById("mBody");
    if (b) {
      if (!b.querySelector("[data-psx-medroom]")) b.insertBefore(criarSeletor(), b.firstChild);
      b.querySelectorAll("[data-psx-medroom] button[data-modo]").forEach(function (c) {
        c.classList.toggle("on", c.getAttribute("data-modo") === modo);
      });
    }
    var f = document.getElementById("mFoot");
    if (f) {
      var cb = f.querySelector("[data-psx-mr-reav]");
      if (modo === PS && !cb) {
        var lbl = document.createElement("label");
        lbl.className = "check";
        lbl.setAttribute("data-psx-mr-reav", "1");
        lbl.innerHTML = '<input type="checkbox"> Reavaliar após medicação';
        var inp = lbl.querySelector("input");
        inp.checked = reavaliar;
        inp.addEventListener("change", function () { reavaliar = inp.checked; });
        var st = f.querySelector(".status");
        if (st) f.insertBefore(lbl, st); else f.appendChild(lbl);
      } else if (modo !== PS && cb) cb.remove();
    }
  }

  /* Os blocos são recriados a cada render — marca os 3 alvos pelo título (o CSS
     do modo PS esconde por atributo, não por ordem do DOM). */
  var BLOCOS_PS = /^(dieta|hidrata|cuidados)/i;
  function marcarBlocos() {
    var b = document.getElementById("mBody"); if (!b) return;
    b.querySelectorAll(":scope > .box").forEach(function (box) {
      var t = ((box.querySelector("h3") || {}).textContent || "").trim();
      if (BLOCOS_PS.test(t)) box.setAttribute("data-psx-mr", "1");
      else if (box.hasAttribute("data-psx-mr")) box.removeAttribute("data-psx-mr");
    });
  }

  function set(m) {
    if (m !== PS && m !== ENF) return;
    if (m === modo) { aplicar(); return; }
    modo = m;
    if (m === ENF) reavaliar = false; // o checkbox só existe no modo PS
    aplicar();
    /* Re-render do hospitalar: a pré-visualização (drawPrev do app) lê hospItems,
       que depende do modo — reabrir o módulo atualiza prévia, blocos e rodapé
       sem perder seleções (estado vive em C.hosp). */
    try { window.PSAPP && window.PSAPP.test && window.PSAPP.test.openMod("hosp"); } catch (_) {}
  }

  /* Observa abertura/renders do #modal: injeta o seletor no modal hospitalar e
     aplica o padrão PS a cada (re)abertura — inclusive após troca de paciente. */
  function sync() {
    var modal = document.getElementById("modal");
    if (!modal || !modal.open) { lastKey = null; return; }
    var t = ((document.getElementById("mTitle") || {}).textContent || "").trim();
    if (!/hospitalar/i.test(t)) { lastKey = null; return; }
    if (t !== lastKey) { lastKey = t; modo = PS; reavaliar = false; } // (re)abertura: sempre padrão PS
    aplicar();
    marcarBlocos();
  }
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
  sync();

  window.PSX_MEDROOM = {
    modo: function () { return modo; },
    reavaliar: function () { return !!reavaliar; },
    reset: function () { modo = PS; reavaliar = false; lastKey = null; aplicar(); }
  };
})();
