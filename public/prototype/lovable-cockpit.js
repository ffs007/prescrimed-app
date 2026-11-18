/* Tela de atendimento "uma tela, uma decisão" (17/11/2026, Dr. Felipe; substitui lovable-layout.js).
   Só apresentação: não altera cálculos, dados clínicos, geradores de PDF nem travas de segurança.
   - Paciente numa faixa única no topo (escreve em C.pac, os mesmos campos da janela "Dados do paciente").
   - Esquerda: condição, conduta e avisos. Direita: o documento aberto, encaixado na página (sem janela por cima).
   - Abas por documento; Emergência abre direto na prescrição hospitalar, o resto na ambulatorial.
   - Assistente e Escores saem de cima do conteúdo e vão para o topo.
   Em telas estreitas (< 1000 px) a janela volta a abrir por cima, como antes. */
(function () {
  "use strict";
  if (window.PSX_COCKPIT) return;
  var WIDE = function () { return window.innerWidth >= 1000; };
  var T = function () { return window.PSAPP && window.PSAPP.test; };
  var Cs = function () { var t = T(); return t ? t.C() : null; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, a) { var e = document.createElement(tag); a = a || {}; for (var k in a) { var v = a[k]; if (v == null) continue; if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null) continue; (Array.isArray(c) ? c : [c]).forEach(function (x) { if (x != null) e.appendChild(typeof x === "string" ? document.createTextNode(x) : x); }); } return e; }
  var fold = function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };

  /* ---------- estilo ---------- */
  var css = [
    ":root,:root[data-theme]{color-scheme:light}",
    "body.ck-on{background:#F7F9FF}",
    /* faixa do paciente */
    "#ckPac{position:sticky;top:var(--ck-top,57px);z-index:30;background:#FFFFFF;border-bottom:1px solid #D8DEE6;box-shadow:0 1px 0 rgba(18,29,38,.03)}",
    "#ckPac .ck-in{max-width:1920px;margin:0 auto;padding:8px 24px 10px;display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 12px}",
    "#ckPac label{display:flex;flex-direction:column;gap:3px;font:600 11px/1.2 Inter,system-ui,sans-serif;letter-spacing:.02em;color:#40484F;text-transform:none}",
    "#ckPac input,#ckPac select{min-height:40px;box-sizing:border-box;padding:0 10px;border:1px solid #C0C7D0;border-radius:8px;font:500 15px Inter,system-ui,sans-serif;color:#121D26;background:#FFFFFF;width:100%}",
    "#ckPac input:focus,#ckPac select:focus{outline:2px solid #005E8A;outline-offset:1px;border-color:#005E8A}",
    "#ckPac .ck-need input,#ckPac .ck-need select{border-color:#B98A1E;background:#FFF8E6}",
    "#ckPac .ck-need span::after{content:' (falta)';color:#6B4500;font-weight:600}",
    "#ckPac .w-nome{flex:2 1 200px}#ckPac .w-idade{flex:0 1 84px}#ckPac .w-un{flex:0 1 92px}#ckPac .w-peso{flex:0 1 92px}#ckPac .w-sexo{flex:0 1 130px}#ckPac .w-gest{flex:0 1 140px}#ckPac .w-alg{flex:2 1 200px}",
    "#ckPac .ck-more{min-height:40px;padding:0 14px;border:1px solid #C0C7D0;border-radius:8px;background:#FFFFFF;color:#121D26;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}",
    "#ckPac .ck-more:hover{border-color:#121D26}",
    /* grade principal */
    "body.ck-on .pm-cockpit:not(.pm-home){display:grid!important;grid-template-columns:minmax(320px,400px) minmax(0,1fr)!important;gap:20px!important;max-width:1920px;padding:16px 24px 24px!important;align-items:start}",
    "body.ck-on .pm-cockpit:not(.pm-home)>.pm-patient,body.ck-on .pm-cockpit:not(.pm-home)>.pm-safety{display:none!important}",
    "body.ck-on .pm-cockpit:not(.pm-home)>.pm-main{grid-column:1;min-width:0}",
    "body.ck-on .top .ptchip{display:none!important}",
    /* coluna da esquerda */
    "body.ck-on #app{padding:0!important;max-width:none!important}",
    "body.ck-on #app>.chead{background:transparent!important;border:0!important;padding:4px 0 0!important;display:block!important}",
    "body.ck-on #app>.chead h1{font-size:30px;line-height:1.1;margin:2px 0 6px}",
    "body.ck-on #app>.chead>.btn{display:none!important}",
    "@media(min-width:1000px){body.ck-on #app>.mods,body.ck-on #app .mods{display:none!important}body.ck-on #app .sumcard{display:none}}",
    "body.ck-on #app>.alertbox.ck-hide{display:none!important}",
    ".ck-card{background:#FFFFFF;border:1px solid #D8DEE6;border-radius:12px;padding:14px 16px;margin:12px 0}",
    ".ck-card h2{margin:0 0 8px;font:700 15px Inter,system-ui,sans-serif;color:#121D26}",
    ".ck-card ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.4;color:#121D26}",
    ".ck-card.ck-bad h2{color:#A4262C}",
    "details.ck-card{padding:0}details.ck-card>summary{min-height:44px;display:flex;align-items:center;padding:0 16px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;color:#121D26}",
    "details.ck-card.ck-bad>summary{color:#A4262C}details.ck-card>div{padding:0 16px 14px;font-size:14px;line-height:1.45;color:#40484F}",
    ".ck-acts{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}",
    ".ck-acts button{min-height:36px;padding:0 10px;border:1px solid #C0C7D0;border-radius:8px;background:#FFFFFF;color:#121D26;font:500 13px Inter,system-ui,sans-serif;cursor:pointer}",
    "body.ck-on #app .ck-moved{display:none!important}",
    /* coluna da direita: abas + documento encaixado */
    "#ckDoc{grid-column:2;min-width:0;position:sticky;top:calc(var(--ck-top,57px) + var(--ck-pac,64px) + 12px);display:flex;flex-direction:column;background:#FFFFFF;border:1px solid #D8DEE6;border-radius:12px;height:calc(100dvh - var(--ck-top,57px) - var(--ck-pac,64px) - 28px - var(--trial-bar-h,0px));overflow:hidden}",
    "#ckTabs{display:flex;flex-wrap:wrap;align-items:center;gap:2px;padding:0 12px;border-bottom:1px solid #D8DEE6;flex:0 0 auto}",
    "#ckTabs button.t{min-height:46px;padding:0 12px;border:0;border-bottom:2px solid transparent;background:transparent;color:#40484F;font:500 14px Inter,system-ui,sans-serif;cursor:pointer}",
    "#ckTabs button.t:hover{color:#121D26}",
    "#ckTabs button.t[aria-current=page]{color:#121D26;font-weight:700;border-bottom-color:#121D26}",
    "#ckTabs button.t.done::after{content:' \\2022';color:#1B5E37}",
    "#ckTabs select{margin-left:auto;min-height:36px;border:1px solid #C0C7D0;border-radius:8px;padding:0 8px;font:500 14px Inter,system-ui,sans-serif;color:#121D26;background:#FFFFFF}",
    "#ckSlot{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;position:relative}",
    "#ckEmpty{margin:auto;color:#40484F;font-size:14px;text-align:center;padding:24px}",
    "#ckSlot>dialog#modal[open]{position:relative!important;inset:auto!important;margin:0!important;width:100%!important;max-width:none!important;height:100%!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:0!important;display:flex!important;flex-direction:column!important;background:#FFFFFF!important;transform:none!important}",
    "#ckSlot>dialog#modal[open] .mhead{flex:0 0 auto}",
    "#ckSlot:not(.ck-aux)>dialog#modal[open] .mhead .x{display:none}",
    "#ckSlot>dialog#modal[open] .mbody{flex:1 1 auto;min-height:0;overflow:auto;max-height:none!important}",
    "#ckSlot>dialog#modal[open] .mfoot{flex:0 0 auto;position:static!important;border-top:1px solid #C0C7D0;background:#FFFFFF}",
    /* flutuantes saem de cima do conteúdo */
    "body.ck-on #fab,body.ck-on #psxCdssTab{display:none!important}",
    ".ck-topbtn{min-height:36px;padding:0 12px;border:1px solid #C0C7D0;border-radius:8px;background:#FFFFFF;color:#121D26;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}",
    "body:not(.ck-on) .ck-topbtn{display:none}",
    "#ckFail{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:2147483000;max-width:min(680px,92vw);background:#FFF1F0;border:1px solid #A4262C;border-radius:10px;padding:12px 14px;box-shadow:0 8px 28px rgba(0,0,0,.18);font:500 14px/1.4 Inter,system-ui,sans-serif;color:#121D26}",
    "#ckFail b{color:#A4262C}#ckFail code{display:block;margin:6px 0;padding:6px 8px;background:#fff;border-radius:6px;font:12px/1.35 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word;max-height:120px;overflow:auto}",
    "#ckFail button{min-height:36px;margin:2px 6px 0 0;padding:0 12px;border:1px solid #C0C7D0;border-radius:8px;background:#fff;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}",
    ".ck-mv{display:flex;flex-wrap:wrap;gap:6px 10px;margin-top:8px;align-items:flex-end}",
    ".ck-mv label{display:flex;flex-direction:column;gap:3px;font:600 11px/1.2 Inter,system-ui,sans-serif;color:#40484F}",
    ".ck-mv input,.ck-mv select{min-height:40px;box-sizing:border-box;padding:0 10px;border:1px solid #C0C7D0;border-radius:8px;font:500 15px Inter,system-ui,sans-serif;color:#121D26;background:#fff}",
    ".ck-mv input{width:84px}.ck-mv select{width:auto}",
    ".ck-mv .ck-need input,.ck-mv .ck-need select{border-color:#B98A1E;background:#FFF8E6}",
    ".ck-mv input:focus,.ck-mv select:focus{outline:2px solid #005E8A;outline-offset:1px;border-color:#005E8A}",
    "@media(max-width:999px){#ckDoc{display:none}body.ck-on .pm-cockpit:not(.pm-home){display:block!important}}"
  ].join("\n");
  document.head.appendChild(el("style", { id: "ckStyle", text: css }));

  /* ---------- paciente ---------- */
  var pacBox = null, refreshT = null, curTitle = "", lastProto = null, auxOpen = false, autoTries = 0;
  function persist() { var C = Cs(); if (!C) return; try { var c = Object.assign({}, C); c.docs = []; localStorage.setItem("psx.case", JSON.stringify(c)); } catch (_) {} }
  function rerenderDoc() {
    clearTimeout(refreshT);
    refreshT = setTimeout(function () { var id = curModId(); if (id && docked()) openById(id); updNeed(); }, 600);
  }
  function setPac(k, v) { var C = Cs(); if (!C) return; C.pac[k] = v; persist(); if (/^(idade|idUn|peso|alergias|gest|sexo)$/.test(k)) rerenderDoc(); else updNeed(); }
  function field(cls, label, input) { return el("label", { class: cls }, el("span", { text: label }), input); }
  function buildPac() {
    var C = Cs(); if (!C) return null; var P = C.pac;
    var inp = function (k, o) { o = o || {}; var i = el("input", { value: P[k] || "", placeholder: o.ph || "", inputmode: o.num ? "decimal" : null, autocomplete: "off", "data-k": k }); i.addEventListener("input", function () { setPac(k, i.value); }); return i; };
    var sel = function (k, opts) { var s = el("select", { "data-k": k }, opts.map(function (o) { return el("option", { value: o[0], text: o[1] }); })); s.value = P[k] || opts[0][0]; s.addEventListener("change", function () { setPac(k, s.value); syncGest(); }); return s; };
    var gest = el("select", { "data-k": "gest" }, [["", "não"], ["1", "sim"]].map(function (o) { return el("option", { value: o[0], text: o[1] }); }));
    gest.value = P.gest ? "1" : ""; gest.addEventListener("change", function () { setPac("gest", !!gest.value); });
    var gestL = field("w-gest", "Gestante", gest);
    function syncGest() { gestL.style.display = (Cs().pac.sexo === "M") ? "none" : ""; }
    var box = el("section", { id: "ckPac", "aria-label": "Dados do paciente" }, el("div", { class: "ck-in" },
      field("w-nome", "Paciente", inp("nome", { ph: "Nome do paciente" })),
      field("w-idade", "Idade", inp("idade", { num: 1 })),
      field("w-un", "Em", sel("idUn", [["anos", "anos"], ["meses", "meses"]])),
      field("w-peso", "Peso (kg)", inp("peso", { num: 1 })),
      field("w-sexo", "Sexo", sel("sexo", [["", "—"], ["F", "Feminino"], ["M", "Masculino"]])),
      gestL,
      field("w-alg", "Alergias", inp("alergias", { ph: "ex.: dipirona, penicilina ou \"nega\"" })),
      el("button", { class: "ck-more", type: "button", text: "Mais dados", title: "Documento, endereço, creatinina e demais dados", onclick: function () { var c = $("#ptChip"); if (c) c.click(); } })));
    syncGest();
    return box;
  }
  function updNeed() {
    if (!pacBox) return; var P = (Cs() || {}).pac || {};
    var need = { idade: !(P.idade || P.nasc), peso: !(parseFloat(String(P.peso || "").replace(",", ".")) > 0), sexo: !P.sexo, alergias: !String(P.alergias || "").trim() };
    $$("[data-k]", pacBox).forEach(function (i) { var k = i.getAttribute("data-k"); if (k in need) i.parentNode.classList.toggle("ck-need", need[k]); });
  }
  function fillPac() { if (!pacBox) return; var P = (Cs() || {}).pac || {}; $$("[data-k]", pacBox).forEach(function (i) { if (document.activeElement === i) return; var k = i.getAttribute("data-k"); i.value = k === "gest" ? (P.gest ? "1" : "") : (P[k] || (i.tagName === "SELECT" ? i.options[0].value : "")); }); updNeed(); }

  /* ---------- documento encaixado ---------- */
  var dlg = function () { return $("#modal"); };
  var docked = function () { var d = dlg(); return !!(d && d.parentNode && d.parentNode.id === "ckSlot"); };
  var homeOf = null;
  function modButtons() { return $$("#app .mods button.mod").map(function (b) { var t = $("b", b); return { b: b, label: t ? t.textContent.trim() : b.textContent.trim(), done: b.classList.contains("done") }; }); }
  function isModTitle(t) { return modButtons().some(function (m) { return m.label === t; }); }
  function curModId() { var t = ($("#mTitle") || {}).textContent || ""; var m = modButtons().find(function (x) { return x.label === t; }); return m ? m.label : null; }
  function openById(label) { var m = modButtons().find(function (x) { return x.label === label; }); if (m) m.b.click(); }
  var PRIMARY = [["Prescrição hospitalar", "Hospitalar"], ["Prescrição ambulatorial", "Receita de alta"], ["Exames laboratoriais", "Exames"], ["Imagem e outros exames", "Imagem"], ["Outros exames complementares", "Imagem"], ["Atestados e declarações", "Atestados"]];
  function drawTabs() {
    var bar = $("#ckTabs"); if (!bar) return;
    var mods = modButtons(), shown = {}, cur = ($("#mTitle") || {}).textContent || "";
    var sig = mods.map(function (m) { return m.label + (m.done ? "+" : ""); }).join("|") + "#" + (docked() && dlg().open ? cur : "");
    if (bar.__sig === sig && bar.childNodes.length) return; bar.__sig = sig; bar.textContent = "";
    PRIMARY.forEach(function (p) { var m = mods.find(function (x) { return x.label === p[0]; }); if (!m || shown[p[1]]) return; shown[p[1]] = 1; m.used = 1;
      bar.appendChild(el("button", { class: "t" + (m.done ? " done" : ""), type: "button", "aria-current": docked() && dlg().open && cur === m.label ? "page" : null, text: p[1], title: m.label, onclick: function () { m.b.click(); } })); });
    var rest = mods.filter(function (m) { return !m.used; });
    if (rest.length) {
      var s = el("select", { "aria-label": "Outros documentos e módulos" }, el("option", { value: "", text: "Mais documentos…" }), rest.map(function (m) { return el("option", { value: m.label, text: m.label + (m.done ? " •" : "") }); }));
      if (rest.some(function (m) { return m.label === cur; }) && docked() && dlg().open) s.value = cur;
      s.addEventListener("change", function () { if (s.value) openById(s.value); });
      bar.appendChild(s);
    }
  }
  function ensureDoc(cockpit) {
    var box = $("#ckDoc");
    if (!box) { box = el("section", { id: "ckDoc", "aria-label": "Documento do atendimento" }, el("nav", { id: "ckTabs", "aria-label": "Documentos do atendimento" }), el("div", { id: "ckSlot" }, el("p", { id: "ckEmpty", text: "Escolha um documento nas abas acima." }))); }
    if (box.parentNode !== cockpit) cockpit.appendChild(box);
    return box;
  }
  function dock() { var d = dlg(), slot = $("#ckSlot"); if (!d || !slot) return; if (!homeOf) homeOf = { parent: d.parentNode, next: d.nextSibling }; if (d.parentNode !== slot) slot.appendChild(d); }
  function undock() { var d = dlg(); if (!d || !homeOf || d.parentNode === homeOf.parent) return; if (d.open && d.parentNode && d.parentNode.id === "ckSlot") d.close(); homeOf.parent.insertBefore(d, homeOf.next && homeOf.next.parentNode === homeOf.parent ? homeOf.next : null); }
  /* a janela de módulo abre encaixada; Dados do paciente, Ajustes e demais janelas continuam por cima */
  function patchDlg() {
  var d0 = dlg();
  if (d0 && !d0.__ck && typeof d0.showModal === "function") {
    d0.__ck = 1; var sm = d0.showModal.bind(d0);
    d0.showModal = function () {
      var t = ($("#mTitle") || {}).textContent || "";
      if (document.body.classList.contains("ck-on") && WIDE() && isModTitle(t) && $("#ckSlot")) { dock(); if (!d0.open) d0.show(); curTitle = t; drawTabs(); var e = $("#ckEmpty"); if (e) e.style.display = "none"; return; }
      if (d0.open && d0.parentNode && d0.parentNode.id === "ckSlot") d0.close();
      undock(); return sm();
    };
    d0.addEventListener("close", function () {
      var wasAux = auxOpen, back = curTitle, pidAt = lastProto;
      auxOpen = false;
      setTimeout(function () {
        var e = $("#ckEmpty"); if (e) e.style.display = ""; drawTabs();
        if (wasAux && back && pidAt === lastProto && document.body.classList.contains("ck-on") && WIDE()) openById(back);
      }, 0);
    });
  }
  }

  /* ---------- coluna da esquerda ---------- */
  function tidyLeft(app) {
    $$(":scope > .alertbox", app).forEach(function (a) {
      if (a.classList.contains("ck-hide")) return;
      var b = $("b", a), lab = b ? b.textContent.trim().replace(/:$/, "") : "", body = a.textContent.replace(b ? b.textContent : "", "").trim();
      a.classList.add("ck-hide");
      if (/^paciente/i.test(lab)) return; /* a faixa do paciente substitui o aviso */
      var card;
      if (/^aten/i.test(lab)) {
        var parts = body.split(/;\s+|\.\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/).map(function (s) { return s.trim().replace(/[.;]$/, ""); }).filter(function (s) { return s.length > 2; });
        card = el("div", { class: "ck-card" }, el("h2", { text: "Conduta" }), el("ol", null, parts.map(function (s) { return el("li", { text: s }); })));
      } else {
        var bad = a.classList.contains("bad") || /n[ãa]o usar/i.test(lab);
        card = el("details", { class: "ck-card" + (bad ? " ck-bad" : "") }, el("summary", { text: lab || "Aviso" }), el("div", { text: body }));
      }
      a.parentNode.insertBefore(card, a.nextSibling);
    });
    /* ações de modelo/protocolo: botões pequenos numa linha só */
    var acts = $$("button", app).filter(function (b) { return /^(Aplicar modelo|Salvar atendimento como modelo|Protocolos desta condi)/.test(b.textContent.trim()) && !b.closest(".ck-acts"); });
    if (acts.length && !$(".ck-acts", app)) {
      var row = el("div", { class: "ck-acts" }, acts.map(function (b) { return el("button", { type: "button", text: b.textContent.trim(), onclick: function () { b.click(); } }); }));
      acts.forEach(function (b) { var w = b.parentNode; b.classList.add("ck-moved"); if (w && w !== app && w.children.length === $$(".ck-moved", w).length) w.classList.add("ck-moved"); });
      app.appendChild(row);
    }
  }

  /* ---------- idade/peso/sexo dentro da janela (telas estreitas, sem a faixa do topo) ---------- */
  var mvT = null;
  function injectMV() {
    var m = $("#modal"); if (!m || !m.open || docked()) return;
    var nm = $("#pmModalName", m); if (!nm || !nm.parentNode) return;
    var C = Cs(); if (!C) return;
    var t = ($("#mTitle") || {}).textContent || ""; if (!isModTitle(t)) return;
    if ($(".ck-mv", nm.parentNode)) return;
    var P = C.pac || (C.pac = {});
    var box = el("div", { class: "ck-mv", "aria-label": "Dados para o cálculo das doses" });
    function fld(label, node, key) { return el("label", { class: "", "data-need": key }, el("span", { text: label }), node); }
    function inp(k, ph) { var i = el("input", { value: P[k] || "", inputmode: "decimal", autocomplete: "off", placeholder: ph || "", "data-mv": k }); i.addEventListener("input", function () { P[k] = i.value; persist(); mark(); later(k); }); return i; }
    function sel(k, opts) { var s2 = el("select", { "data-mv": k }, opts.map(function (o) { return el("option", { value: o[0], text: o[1] }); })); s2.value = P[k] || opts[0][0]; s2.addEventListener("change", function () { P[k] = s2.value; persist(); mark(); later(k); }); return s2; }
    var need = {};
    function mark() {
      var Q = (Cs() || {}).pac || {};
      need = { idade: !(Q.idade || Q.nasc), peso: !(parseFloat(String(Q.peso || "").replace(",", ".")) > 0), sexo: !Q.sexo };
      $$("label[data-need]", box).forEach(function (l) { l.classList.toggle("ck-need", !!need[l.getAttribute("data-need")]); });
    }
    function later(k) {
      clearTimeout(mvT);
      mvT = setTimeout(function () {
        var id = curModId(), a = document.activeElement, key = a && a.getAttribute && a.getAttribute("data-mv");
        if (id) { openById(id); setTimeout(function () { var f = $('.ck-mv [data-mv="' + key + '"]'); if (f && key) { try { f.focus(); var v = f.value; if (f.setSelectionRange && f.type === "text") f.setSelectionRange(v.length, v.length); } catch (_) {} } }, 250); }
      }, 900);
    }
    box.appendChild(fld("Idade", inp("idade", "ex.: 64"), "idade"));
    box.appendChild(fld("Em", sel("idUn", [["anos", "anos"], ["meses", "meses"]])));
    box.appendChild(fld("Peso (kg)", inp("peso", "ex.: 72"), "peso"));
    box.appendChild(fld("Sexo", sel("sexo", [["", "—"], ["F", "Feminino"], ["M", "Masculino"]]), "sexo"));
    mark();
    nm.parentNode.appendChild(box);
  }

  /* ---------- botão de módulo que não abre: corrige o estado e tenta de novo; se falhar, mostra o erro ---------- */
  var lastErr = "", retrying = false;
  window.addEventListener("error", function (e) { lastErr = String(e.message || e.error) + " @" + String(e.filename || "").split("/").pop() + ":" + (e.lineno || ""); });
  window.addEventListener("unhandledrejection", function (e) { lastErr = "promessa: " + String((e.reason && e.reason.message) || e.reason); });
  function modalVisible() { var d = dlg(); return !!(d && d.open && d.getBoundingClientRect().width > 50); }
  function failBanner(label) {
    var old = $("#ckFail"); if (old) old.remove();
    var info = "Módulo: " + label + "\nErro: " + (lastErr || "nenhum erro registrado") + "\nTela: " + window.innerWidth + "x" + window.innerHeight + "\nAberta: " + (dlg() ? dlg().open : "sem janela");
    var box = el("div", { id: "ckFail", role: "alert" }, el("b", { text: "Não consegui abrir “" + label + "”." }), el("code", { text: info }),
      el("button", { type: "button", text: "Tentar de novo", onclick: function () { box.remove(); var m = modBtns2().find(function (x) { return x.label === label; }); if (m) m.b.click(); } }),
      el("button", { type: "button", text: "Copiar diagnóstico", onclick: function () { try { navigator.clipboard.writeText(info); } catch (_) {} } }),
      el("button", { type: "button", text: "Fechar", onclick: function () { box.remove(); } }));
    document.body.appendChild(box);
  }
  function modBtns2() { return modButtons(); }
  document.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest("#app .mods button.mod"); if (!b) return;
    var t = $("b", b); var label = (t ? t.textContent : b.textContent).trim();
    if (!PRIMARY.some(function (p) { return p[0] === label; })) return;
    var old = $("#ckFail"); if (old) old.remove();
    setTimeout(function () {
      if (modalVisible()) return;
      var d = dlg();
      if (!retrying) {
        retrying = true;
        try { if (d && d.open) d.close(); } catch (_) {}
        setTimeout(function () {
          b.click();
          setTimeout(function () { retrying = false; if (!modalVisible()) failBanner(label); }, 700);
        }, 80);
      }
    }, 700);
  }, true);

  /* ---------- topo ---------- */
  function topButtons() {
    var top = $(".top .wrap") || $(".top"); if (!top || $("#ckTopA")) return;
    var cfg = $("#btnCfg");
    var mk = function (id, text, fn) { return el("button", { id: id, class: "ck-topbtn", type: "button", text: text, onclick: fn }); };
    var a = mk("ckTopS", "Escores", function () { var t = $("#psxCdssTab"); if (t) t.click(); });
    var b = mk("ckTopA", "Assistente", function () { var f = $("#fab"); if (f) f.click(); });
    if (cfg && cfg.parentNode) { cfg.parentNode.insertBefore(a, cfg); cfg.parentNode.insertBefore(b, cfg); } else { top.appendChild(a); top.appendChild(b); }
  }

  /* ---------- ciclo ---------- */
  function apply() {
    var app = $("#app"); if (!app) return;
    patchDlg();
    try { injectMV(); } catch (e) {}
    var cond = !!$(":scope > .chead", app), cockpit = app.closest(".pm-cockpit");
    document.documentElement.setAttribute("data-theme", "light");
    document.body.classList.toggle("ck-on", cond);
    var top = $(".top"); if (top) document.documentElement.style.setProperty("--ck-top", top.offsetHeight + "px");
    topButtons();
    if (!cond) { if (pacBox) { pacBox.remove(); } undock(); var dk = $("#ckDoc"); if (dk) dk.remove(); lastProto = null; return; }
    if (!pacBox) pacBox = buildPac();
    if (pacBox && !pacBox.isConnected && top) { top.parentNode.insertBefore(pacBox, top.nextSibling); fillPac(); }
    if (pacBox) document.documentElement.style.setProperty("--ck-pac", pacBox.offsetHeight + "px");
    tidyLeft(app);
    if (cockpit && WIDE()) {
      ensureDoc(cockpit); drawTabs();
      var p = window.PSAPP && window.PSAPP.pr && window.PSAPP.pr.current(), pid = p && p.id;
      if (pid && pid !== lastProto) { lastProto = pid; autoTries = 0; fillPac(); }
      var dd = dlg(), t = ($("#mTitle") || {}).textContent || "";
      if (dd && dd.open && docked()) {
        if (isModTitle(t)) { curTitle = t; auxOpen = false; } else auxOpen = true;
      }
      var slot = $("#ckSlot"); if (slot) slot.classList.toggle("ck-aux", !!(dd && dd.open && docked() && auxOpen));
      if (pid && !(dd && dd.open) && autoTries < 3) {
        autoTries++;
        var want = /emerg/i.test(fold(p.cat)) ? "Prescrição hospitalar" : "Prescrição ambulatorial";
        setTimeout(function () { var d2 = dlg(); if (!(d2 && d2.open) && document.body.classList.contains("ck-on")) openById(want); }, 120);
      }
    }
  }
  var sched = false;
  new MutationObserver(function () { if (sched) return; sched = true; setTimeout(function () { sched = false; try { apply(); } catch (e) { console.warn("cockpit", e); } }, 16); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
  window.addEventListener("resize", function () { if (!WIDE() && docked()) undock(); apply(); });
  window.PSX_COCKPIT = { apply: apply, version: 1 };
  apply();
})();
