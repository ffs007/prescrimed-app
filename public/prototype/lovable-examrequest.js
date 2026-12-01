/* Fatia 7 — Pedido interno de exames do pronto-socorro (modo PADRÃO) com APAC
   preservada como opção em 1 clique. O módulo de exames do app (app.js examRender)
   virava laudo APAC incondicionalmente — APAC pede CID/CNS/mãe/endereço que 149
   condições curadas nem têm, e travava o médico de PS. Aqui:
   · Seletor de modo no topo dos modais de Exames (lab e imagem): "Pedido na
     unidade (PS)" é o padrão em toda abertura e após troca de paciente/condição;
     "APAC / Regulação" é opt-in e preserva 100% o fluxo original (ApacPDF.build,
     alerta de dados, folha por exame, CID obrigatório). Alternar NÃO toca em
     lab.sel / comp.sel (contrato usado por escores, templates e encaminhamento).
   · Modo PS: gera um Pedido Interno enxuto (window.PSX_EXAMREQ.build) — cabeçalho
     da unidade, paciente (só exige NOME via needNome no app), data/hora, lista
     numerada com código SIGTAP, indicação clínica/CID e observações apenas se
     preenchidos, assinatura. jsPDF a4 → passa pelo portão de identidade do médico
     (lovable-identity), pelo "Revisei este documento" (lovable-documents) e pelo
     portão de gestação/radiação (lovable-safety), que interceptam o clique ANTES
     deste módulo.
   Elementos de burocracia APAC no modal ganham a classe .apac-only no app.js;
     este módulo esconde .apac-only enquanto o modo PS está ativo (#modal.psx-ps). */
(function () {
  "use strict";
  if (window.PSX_EXAMREQ) return;

  var PS = "ps", APAC = "apac";
  var modo = PS;      // sempre PS em nova abertura; reset controlado em sync()
  var lastKey = null; // título da janela aberta — detecta (re)abertura/troca de módulo

  /* ---------- CSS: modo PS esconde a burocracia APAC ---------- */
  var style = document.createElement("style");
  style.textContent = "#modal.psx-ps .apac-only{display:none !important}";
  document.head.appendChild(style);

  /* ---------- estado ---------- */
  function caso() {
    try { return (window.PSAPP && window.PSAPP.test && window.PSAPP.test.C()) || {}; }
    catch (_) { return {}; }
  }

  /* ---------- SIGTAP: código → nome (mesma fonte de texto do app) ---------- */
  var NOMES = null;
  function nomes() {
    if (NOMES) return NOMES;
    NOMES = {};
    [window.SIGTAP_IMG, window.SIGTAP_LAB].forEach(function (s) {
      String(s || "").split("\n").forEach(function (l) {
        var i = l.indexOf("|"); if (i > 0) NOMES[l.slice(0, i)] = l.slice(i + 1);
      });
    });
    return NOMES;
  }
  function fmtCode(c) { return /^\d{10}$/.test(c) ? c.replace(/^(\d{2})(\d{2})(\d{2})(\d{3})(\d)$/, "$1.$2.$3.$4-$5") : c; }

  /* ---------- seletor de modo ---------- */
  function criarSeletor() {
    var box = document.createElement("div");
    box.className = "box";
    box.setAttribute("data-psx-xmode", "1");
    box.innerHTML =
      '<h3>Destino do pedido</h3>' +
      '<div class="chips">' +
      '<button class="chip" type="button" data-modo="ps">Pedido na unidade (PS)</button>' +
      '<button class="chip" type="button" data-modo="apac">APAC / Regulação</button>' +
      '</div>' +
      '<small class="note">“Pedido na unidade (PS)” é o padrão do pronto-socorro: só exige o nome do paciente e sai em uma folha enxuta. “APAC / Regulação” gera o laudo oficial do SUS (CID obrigatório e dados completos de identificação).</small>';
    box.querySelectorAll("button[data-modo]").forEach(function (b) {
      b.addEventListener("click", function () { set(b.getAttribute("data-modo")); });
    });
    return box;
  }

  function aplicar() {
    var modal = document.getElementById("modal");
    if (modal) modal.classList.toggle("psx-ps", modo === PS);
    var b = document.getElementById("mBody");
    if (!b) return;
    if (!b.querySelector("[data-psx-xmode]")) b.insertBefore(criarSeletor(), b.firstChild);
    b.querySelectorAll("[data-psx-xmode] button[data-modo]").forEach(function (c) {
      c.classList.toggle("on", c.getAttribute("data-modo") === modo);
    });
  }

  function set(m) {
    if (m !== PS && m !== APAC) return;
    modo = m;
    aplicar();
  }

  /* Observa abertura/renders do #modal: injeta o seletor nos modais de exames e
     aplica o padrão PS a cada (re)abertura — inclusive após troca de paciente. */
  /* "Imagem e outros exames" é o título do MODS; lovable-documents renomeia o
     botão da lista para "Outros exames complementares" — casar os dois nomes. */
  var LAB_RE = /laborator/i, IMG_RE = /imagem|complementares/i;
  function sync() {
    var modal = document.getElementById("modal");
    if (!modal || !modal.open) { lastKey = null; return; }
    var t = ((document.getElementById("mTitle") || {}).textContent || "").trim();
    var lab = LAB_RE.test(t), img = IMG_RE.test(t);
    if (!lab && !img) { lastKey = null; return; }
    var key = (lab ? "lab" : "img") + "|" + t;
    if (key !== lastKey) { lastKey = key; modo = PS; } // (re)abertura: sempre padrão PS
    aplicar();
  }
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
  sync();

  /* ---------- PDF: Pedido Interno de PS ---------- */
  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/[→⇒]/g, "->").replace(/[←]/g, "<-")
      .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[−‐‑]/g, "-").replace(/×/g, "x")
      .replace(/µ/g, "u").replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF–—…•°ºª€]/g, "");
  }
  function up(s) { return clean(s).toUpperCase().replace(/\s+/g, " ").trim(); }
  function idadeTxt(P) {
    if (P.idade) return String(P.idade) + " " + (P.idUn === "meses" ? "meses" : "anos");
    var m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(P.nasc || "");
    if (m) { var a = (Date.now() - new Date(+m[3], +m[2] - 1, +m[1]).getTime()) / (365.25 * 24 * 3600 * 1000); if (a >= 0) return Math.floor(a) + " anos"; }
    return "";
  }
  function sexoTxt(P) { return P.sexo === "M" ? "Masculino" : P.sexo === "F" ? "Feminino" : ""; }

  /* o: { sel (código→{just}), cid, desc, obs, cfg } — devolve { doc }, o mesmo
     contrato que o pdfBar do app consome (out.doc.output("arraybuffer")). */
  function build(o) {
    if (!window.jspdf || !window.jspdf.jsPDF) throw new Error("gerador de PDF não carregou");
    var codes = Object.keys(o.sel || {});
    if (!codes.length) throw new Error("marque ao menos um exame.");
    var jsPDF = window.jspdf.jsPDF;
    var C = caso(), P = C.pac || {};
    var E2 = (o.cfg && o.cfg.estab) || {}, S = (o.cfg && o.cfg.sol) || {};
    var doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    var W = 210, H = 297, L = 14, R = W - 14, y = 28, page = 1;

    function f(st, sz) { doc.setFont("helvetica", st); doc.setFontSize(sz); }
    function need(h) { if (y + h > H - 36) { f("normal", 7); doc.text("Página " + page, L, H - 10); doc.text("Gerado no PrescriMed — conferir antes de assinar", R, H - 10, { align: "right" }); doc.addPage(); page++; y = 28; } }

    /* cabeçalho (padrão visual do docs-pdf.js) */
    f("bold", 10.5); doc.text(clean(E2.nome || ""), L, 14);
    f("normal", 8); doc.text(clean([E2.cnes ? "CNES " + E2.cnes : "", E2.endereco, E2.cidade, E2.telefone ? "Tel. " + E2.telefone : ""].filter(Boolean).join("  ·  ")), L, 18.5);
    f("bold", 13); doc.text("SOLICITAÇÃO DE EXAMES", R, 14, { align: "right" });
    f("normal", 8.5); doc.text(clean("PRONTO-SOCORRO · " + hoje() + " " + hora()), R, 18.5, { align: "right" });
    doc.setDrawColor(180); doc.setLineWidth(0.3); doc.line(L, 22, R, 22);

    /* paciente */
    f("bold", 7); doc.text("PACIENTE", L, y - 3); f("bold", 11); doc.text(doc.splitTextToSize(up(P.nome) || "—", 118)[0], L, y + 1);
    var isx = [idadeTxt(P), sexoTxt(P)].filter(Boolean).join(" · ");
    f("bold", 7); doc.text("IDADE/SEXO", L + 124, y - 3); f("normal", 10); doc.text(clean(isx || "—"), L + 124, y + 1);
    y += 8;
    f("bold", 7); doc.text("DATA/HORA", L, y - 3); f("normal", 10); doc.text(clean(hoje() + " " + hora()), L, y + 1);
    var ind = [o.desc ? clean(o.desc) : "", o.cid ? "CID " + clean(o.cid) : ""].filter(Boolean).join(" — ");
    if (ind) { f("bold", 7); doc.text("INDICAÇÃO CLÍNICA", L, y + 4.5); f("normal", 9.5); doc.text(doc.splitTextToSize(ind, R - L), L, y + 9); y += 14; } else y += 8;

    /* lista numerada de exames */
    need(10);
    f("bold", 8); doc.text("Nº", L, y + 2); doc.text("EXAMES SOLICITADOS", L + 9, y + 2);
    doc.setDrawColor(200); doc.line(L, y + 4.5, R, y + 4.5); y += 8;
    codes.forEach(function (c, i) {
      var nm = (nomes()[c] || c).trim();
      var ls = doc.splitTextToSize((i + 1) + ".  " + nm, R - L - 9);
      need(ls.length * 5 + 3);
      f("bold", 9.6); doc.text(String(i + 1) + ".", L + 1, y + 3); f("normal", 9.6); doc.text(ls, L + 9, y + 3);
      y += ls.length * 4.8;
      f("normal", 7.4); doc.setTextColor(90); doc.text("SIGTAP " + fmtCode(c), L + 9, y + 1); doc.setTextColor(0); y += 4.6;
      var just = (o.sel[c] || {}).just;
      if (just) { var j = doc.splitTextToSize(clean(just), R - L - 15); need(j.length * 4.2); f("italic", 8); doc.text(j, L + 15, y + 2); y += j.length * 4.2 + 1.4; }
      y += 1.6;
    });

    /* observações */
    if (String(o.obs || "").trim()) {
      var ob = doc.splitTextToSize(clean(o.obs), R - L);
      need(ob.length * 4.6 + 10);
      y += 3; f("bold", 8); doc.text("OBSERVAÇÕES", L, y + 2); doc.setDrawColor(200); doc.line(L, y + 4.5, R, y + 4.5); y += 8;
      f("normal", 9); doc.text(ob, L, y + 3); y += ob.length * 4.6;
    }

    /* assinatura (mesma posição padrão do docs-pdf.js) */
    need(22);
    y += 12;
    doc.setDrawColor(120); doc.setLineWidth(0.35); doc.line(W / 2 - 30, y, W / 2 + 30, y);
    f("bold", 9); doc.text(clean(S.nome || ""), W / 2, y + 4.5, { align: "center" });
    f("normal", 8.5); doc.text(clean(S.conselho || ""), W / 2, y + 8.5, { align: "center" });
    f("normal", 7); doc.text("Página " + page, L, H - 10); doc.text("Gerado no PrescriMed — conferir antes de assinar", R, H - 10, { align: "right" });
    return { doc: doc };
  }

  function hoje() { var d = new Date(); var p2 = function (n) { return (n < 10 ? "0" : "") + n; }; return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function hora() { var d = new Date(); var p2 = function (n) { return (n < 10 ? "0" : "") + n; }; return p2(d.getHours()) + ":" + p2(d.getMinutes()); }

  window.PSX_EXAMREQ = {
    modo: function () { return modo; },
    set: set,
    build: build,
    /* conveniência para testes/e2e: força o padrão PS (mesma regra de abertura) */
    reset: function () { modo = PS; lastKey = null; aplicar(); }
  };
})();
