/* Nenhum PDF sai sem identificar o médico (nome + conselho). Envolve o jsPDF por fora do carimbo:
   todo gerador (receita, controle, atestado, APAC, relatórios) passa por output/save, então um único
   ponto cobre todos. Sem isso o app imprimia um prescritor padrão alheio. */
(function () {
  "use strict";
  var NS = window.jspdf; if (!NS || !NS.jsPDF || NS.jsPDF.__psxIdent) return;
  var Prev = NS.jsPDF;

  function cfg() { try { return JSON.parse(localStorage.getItem("psx.cfg") || "null") || {}; } catch (_) { return {}; } }
  function ok() { var s = cfg().sol || {}; return !!(String(s.nome || "").trim() && String(s.conselho || "").trim()); }
  var shown = 0;
  function warn() {
    var now = Date.now(); if (now - shown < 1500) return; shown = now;
    try { alert("Antes de gerar documentos, informe seu nome e seu CRM (ex.: CRM-GO 12345) em Ajustes > Médico solicitante."); } catch (_) {}
    try { var b = document.getElementById("btnCfg"); if (b) b.click(); } catch (_) {}
  }

  function Guarded() {
    var args = Array.prototype.slice.call(arguments);
    var doc = new (Function.prototype.bind.apply(Prev, [null].concat(args)))();
    var o = args[0] || {}, a4 = String(o.format || "").toLowerCase() === "a4"; // cartões (escore/protocolo) não têm prescritor
    ["output", "save"].forEach(function (m) {
      var f = doc[m];
      if (a4 && typeof f === "function") doc[m] = function () {
        if (!ok()) { warn(); throw new Error("informe seu nome e CRM em Ajustes > Médico solicitante."); }
        return f.apply(doc, arguments);
      };
    });
    return doc;
  }
  Object.keys(Prev).forEach(function (key) { try { Guarded[key] = Prev[key]; } catch (_) {} });
  Guarded.prototype = Prev.prototype; Guarded.API = Prev.API; Guarded.__psxIdent = true;
  NS.jsPDF = Guarded;
  window.PSX_IDENT = { ok: ok, warn: warn };
})();
