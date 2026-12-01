/* Impressão rápida de plantão (aditivo, Fatia após a 8):
   · Enter no campo de nome do paciente (cockpit #ckPac, campo "Paciente" injetado
     nos modais pelo redesign #pmModalName e painel .pm-name-in) → atualiza
     C.pac.nome e aciona o fluxo OFICIAL de "Gerar PDF" do documento ativo — o
     clique passa por TODOS os portões existentes (lovable-safety, lovable-identity,
     lovable-documents "Revisei", needNome, hospItems.erros), que continuam
     intocáveis e decidem antes deste módulo.
   · Botão "Imprimir" ao lado de "Gerar PDF"/"Baixar PDF" nas barras #mFoot dos
     documentos do app e no rodapé do modal de atestados (#lovableDocumentsFoot):
     mesma validação; com nome vazio, foca o campo de nome com placeholder de
     orientação em vez de gerar.
   · Impressão: envolve window.jspdf.jsPDF (por fora do gate de identidade, que
     já envolveu antes) — quando a geração vem do fluxo rápido, chama autoPrint()
     nessa instância e captura o arraybuffer do output; PDF sai em iframe oculto
     com print() e cai para abrir em nova aba se o iframe não imprimir.
   Fail-safe: sem gerador/sem modal/sem status → nenhuma impressão acontece. */
(function () {
  "use strict";
  if (window.PSX_QUICKPRINT) return;

  /* ---------- wrapper jsPDF: autoPrint + captura do último arraybuffer ---------- */
  var NS = window.jspdf;
  if (NS && NS.jsPDF && !NS.jsPDF.__psxQuick) {
    var Base = NS.jsPDF;
    function Quick() {
      var doc = new (Function.prototype.bind.apply(Base, [null].concat(Array.prototype.slice.call(arguments))))();
      try {
        if (window.__psxQP_autoNext) { try { doc.autoPrint(); } catch (_) {} } // só no fluxo rápido
        var out = doc.output;
        if (typeof out === "function") doc.output = function () {
          var r = out.apply(doc, arguments);
          if (String(arguments[0]) === "arraybuffer") { window.__psxQP_lastAb = r; window.__psxQP_lastTs = Date.now(); }
          return r;
        };
      } catch (_) {}
      return doc;
    }
    Object.keys(Base).forEach(function (k) { try { Quick[k] = Base[k]; } catch (_) {} });
    Quick.prototype = Base.prototype; Quick.API = Base.API; Quick.__psxQuick = true;
    NS.jsPDF = Quick;
  }

  /* ---------- helpers ---------- */
  function C() { try { return (window.PSAPP && window.PSAPP.test && window.PSAPP.test.C()) || null; } catch (_) { return null; } }
  function nomeVazio() { var c = C(); return !(c && c.pac && String(c.pac.nome || "").trim()); }

  function footAtivo() {
    var d1 = document.getElementById("lovableDocumentsModal");
    if (d1 && d1.open) return document.getElementById("lovableDocumentsFoot");
    var d2 = document.getElementById("modal");
    if (d2 && d2.open) return document.getElementById("mFoot");
    return null;
  }
  function botaoGerar(foot) {
    return Array.prototype.slice.call(foot.querySelectorAll("button")).find(function (b) { return (b.textContent || "").trim() === "Gerar PDF"; }) || null;
  }

  function focarNome() {
    var alvos = ['#ckPac [data-k="nome"]', ".pm-modal-name input", ".pm-name-in"];
    for (var i = 0; i < alvos.length; i++) {
      var el = document.querySelector(alvos[i]);
      if (el && (el.offsetWidth || el.offsetHeight)) {
        el.setAttribute("placeholder", "Digite o nome do paciente e pressione Enter para imprimir");
        try { el.focus(); } catch (_) {}
        return el;
      }
    }
    return null;
  }

  /* ---------- impressão do arraybuffer capturado ---------- */
  var ultimo = { at: null, acao: null };
  function imprimirAb(ab) {
    try {
      var url = URL.createObjectURL(new Blob([ab], { type: "application/pdf" }));
      var fr = document.createElement("iframe");
      fr.setAttribute("data-psx-qp-frame", "1");
      fr.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:.01;border:0;";
      document.body.appendChild(fr);
      var conclui = function (acao) { ultimo.acao = acao; setTimeout(function () { try { URL.revokeObjectURL(url); } catch (_) {} try { fr.remove(); } catch (_) {} }, 60000); };
      fr.onload = function () {
        try { fr.contentWindow.print(); conclui("iframe"); }
        catch (_) { abrir(url, conclui); }
      };
      fr.src = url;
      setTimeout(function () { if (ultimo.acao === null) abrir(url, conclui); }, 4000);
    } catch (_) { ultimo.acao = "falhou"; }
  }
  function abrir(url, conclui) { ultimo.acao = "aba"; try { window.open(url, "_blank"); } catch (_) {} if (conclui) conclui("aba"); }

  /* ---------- fluxo rápido: clicar o Gerar PDF oficial e aguardar o desfecho ---------- */
  var rodando = false;
  function gerarEImprimir() {
    var foot = footAtivo(), gen = foot && botaoGerar(foot);
    if (!gen || gen.disabled || rodando) return;
    rodando = true;
    var t0 = Date.now();
    window.__psxQP_autoNext = true; // o próximo PDF gerado sai com autoPrint (só este)
    ultimo = { at: t0, acao: null };
    gen.click(); // portões capture do document decidem ANTES do handler do app
    var timer = setInterval(function () {
      var st = foot.querySelector(".status");
      var ok = !!(st && /\bok\b/.test(st.className));
      var err = !!(st && /\berr\b/.test(st.className));
      var gate = !!(document.getElementById("psxSafeDlg") || {}).open;
      var novoPdf = window.__psxQP_lastTs > t0;
      if (!(novoPdf || err || gate || Date.now() - t0 > 12000)) return;
      clearInterval(timer);
      rodando = false;
      window.__psxQP_autoNext = false; // cancela o autoPrint se o PDF não veio
      if (novoPdf && window.__psxQP_lastAb) { imprimirAb(window.__psxQP_lastAb); return; }
      if (err && nomeVazio()) focarNome();
      /* gate (gestação/blocos) ou timeout: nenhuma impressão — o portão decidiu */
    }, 150);
  }

  /* ---------- Enter no nome do paciente ---------- */
  var CAMPOS_NOME = '#ckPac [data-k="nome"], .pm-modal-name input, .pm-name-in';
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || e.shiftKey || e.altKey || e.ctrlKey) return;
    var t = e.target;
    if (!(t && t.matches && t.matches(CAMPOS_NOME))) return;
    var c = C(); if (!c || !c.pac) return;
    var v = String(t.value || "").trim();
    if (v) c.pac.nome = v; // sem esperar nada: o estado já acompanha o input, isto é garantia
    if (!footAtivo()) return; // sem documento ativo, Enter não gera nada
    e.preventDefault();
    gerarEImprimir();
  }, true);

  /* ---------- botão "Imprimir" ao lado do Gerar PDF ---------- */
  function injetar(foot) {
    if (!foot) return;
    var gen = botaoGerar(foot);
    var imp = foot.querySelector("[data-psx-qp]");
    if (!gen) { if (imp) imp.remove(); return; }
    if (imp) return;
    imp = document.createElement("button");
    imp.type = "button";
    imp.className = "btn";
    imp.setAttribute("data-psx-qp", "1");
    imp.setAttribute("title", "Gera o PDF passando pelos portões de segurança e abre a impressão");
    imp.textContent = "Imprimir";
    gen.after(imp);
    imp.addEventListener("click", function () {
      if (nomeVazio()) { focarNome(); return; }
      gerarEImprimir();
    });
  }
  new MutationObserver(function () { injetar(document.getElementById("mFoot")); injetar(document.getElementById("lovableDocumentsFoot")); })
    .observe(document.body, { childList: true, subtree: true });
  injetar(document.getElementById("mFoot")); injetar(document.getElementById("lovableDocumentsFoot"));

  window.PSX_QUICKPRINT = {
    gerarEImprimir: gerarEImprimir,
    focarNome: focarNome,
    get ultimo() { return ultimo; }
  };
})();
