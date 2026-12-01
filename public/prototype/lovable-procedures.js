/* Procedimentos curados no Box de Emergência (aditivo).
   Substitui, na aba "Procedimentos", a lista legada (8 itens) pelos 24
   procedimentos do default-workspace (curadoria Dr. Felipe) — os 8 legados
   estão contidos nos 24 (dedupe por cobertura). Só age quando a aba abre.
   Ilustrações: tenta /assets/procedimentos/box-NN.webp (padrão de Fatia 10);
   se o .webp ainda não existe no disco, cai limpo para o SVG de PSX_PROC_IMAGES
   — nunca exibe imagem quebrada. Clique/touch abre lightbox com zoom; Esc fecha. */
(function () {
  "use strict";
  function el(tag, a) { var e = document.createElement(tag); a = a || {}; Object.keys(a).forEach(function (k) { var v = a[k]; if (v == null) return; if (k === "text") e.textContent = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }); for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c != null) e.append(c); }); return e; }

  (function () { if (document.getElementById("procImgCss")) return; var s = document.createElement("style"); s.id = "procImgCss"; s.textContent =
    ".proc-fig{margin:8px 0 4px;max-width:420px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--surface);cursor:zoom-in}" +
    ".proc-fig svg{display:block;width:100%;height:auto}" +
    ".proc-fig img{display:block;width:100%;height:auto;min-height:24px}" +
    ".proc-fig figcaption{font:11px var(--f-mono);color:var(--muted);padding:4px 10px;border-top:1px solid var(--line);background:var(--soft)}" +
    "#psxProcLb{position:fixed;inset:0;background:rgba(8,12,16,.78);display:none;align-items:center;justify-content:center;z-index:2147483000;padding:28px}" +
    "#psxProcLb.on{display:flex}" +
    "#psxProcLb .psx-lb-corpo{max-width:min(92vw,860px);max-height:86vh;overflow:auto;border-radius:12px;background:var(--surface,#fff);box-shadow:0 12px 48px rgba(0,0,0,.55)}" +
    "#psxProcLb .psx-lb-corpo img{display:block;max-width:100%;max-height:82vh;width:auto;height:auto;margin:0 auto}" +
    "#psxProcLb .psx-lb-corpo svg{display:block;width:100%;height:auto}" +
    "#psxProcLb .psx-lb-fechar{position:fixed;top:14px;right:14px;background:#fff;color:#111;border:0;border-radius:8px;padding:8px 16px;font-weight:700;font-size:14px;cursor:pointer}"; document.head.appendChild(s); })();

  /* ---- lightbox (uma instância, reutilizada) ---- */
  var lb = null;
  function abrirLightbox(nodo) {
    if (!lb) {
      lb = el("div", { id: "psxProcLb", role: "dialog", "aria-label": "Ilustração ampliada" },
        el("button", { type: "button", class: "psx-lb-fechar", text: "Fechar" }),
        el("div", { class: "psx-lb-corpo" }));
      document.body.appendChild(lb);
      lb.addEventListener("click", function (ev) { if (ev.target === lb) fecharLightbox(); });
      lb.querySelector(".psx-lb-fechar").addEventListener("click", fecharLightbox);
      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && lb.classList.contains("on")) { ev.stopPropagation(); ev.preventDefault(); fecharLightbox(); }
      }, true);
    }
    var corpo = lb.querySelector(".psx-lb-corpo");
    corpo.textContent = "";
    corpo.appendChild(nodo);
    lb.classList.add("on");
    lb.querySelector(".psx-lb-fechar").focus();
  }
  function fecharLightbox() { if (!lb) return; lb.classList.remove("on"); lb.querySelector(".psx-lb-corpo").textContent = ""; }

  /* ---- figura: tenta o .webp; onerror cai para o SVG (ou remove a figura) ---- */
  function arquivoWebp(p) {
    var i = p.ilus || null;
    var nome = (i && i.arquivo) || ("box-" + String(p.id || "").replace(/^BOX-/i, "").toLowerCase() + ".webp");
    var v = (i && i.versao) ? ("?v=" + encodeURIComponent(i.versao)) : "";
    return "/assets/procedimentos/" + nome + v;
  }
  function figIlustracao(p) {
    if (!p || !p.id) return null;
    var svg = window.PSX_PROC_IMAGES && window.PSX_PROC_IMAGES[p.id];
    var fig = el("figure", { class: "proc-fig", title: "Clique para ampliar" });
    var corpo = el("div", { class: "proc-fig-corpo" });
    function cairParaSvg() {
      if (svg) { corpo.textContent = ""; corpo.insertAdjacentHTML("afterbegin", svg); }
      else if (fig.parentNode) fig.parentNode.removeChild(fig); // nem webp nem svg: nada de imagem quebrada
    }
    var im = el("img", { src: arquivoWebp(p), loading: "lazy", alt: "Ilustração anatômica — " + p.n });
    im.addEventListener("error", function () { if (im.parentNode) im.parentNode.removeChild(im); cairParaSvg(); });
    corpo.appendChild(im);
    fig.appendChild(corpo);
    fig.appendChild(el("figcaption", { text: "Ilustração — não substitui a técnica descrita. Clique para ampliar." }));
    fig.addEventListener("click", function () {
      var ativo = corpo.querySelector("img, svg");
      if (!ativo) return;
      var zoom;
      if (ativo.tagName === "IMG") zoom = el("img", { src: ativo.getAttribute("src"), alt: ativo.alt });
      else { zoom = el("div"); zoom.insertAdjacentHTML("afterbegin", ativo.outerHTML); }
      abrirLightbox(zoom);
    });
    return fig;
  }

  function renderCurado() {
    var P = window.PSX_PROCEDURES || [];
    if (!P.length) return null;
    var cats = [];
    P.forEach(function (p) { var c = cats.find(function (x) { return x.n === p.cat; }); if (!c) { c = { n: p.cat, itens: [] }; cats.push(c); } c.itens.push(p); });
    var wrap = el("div", { class: "cd" }, el("h3", { text: "Procedimentos — passo a passo (curadoria)" }));
    cats.forEach(function (c) {
      var det = el("details", { open: "open" }, el("summary", { text: c.n + " (" + c.itens.length + ")" }));
      c.itens.forEach(function (p) {
        var tags = [];
        if (p.urg === "emergencia") tags.push("EMERGÊNCIA");
        if (p.tempo) tags.push("~" + p.tempo + " min");
        if (p.dif) tags.push("dificuldade " + p.dif + "/3");
        var inner = el("div", { style: "margin:8px 0 4px;padding-left:14px;border-left:2px solid var(--line)" });
        inner.appendChild(el("strong", { text: p.n }));
        var fig = figIlustracao(p);
        if (fig) inner.appendChild(fig);
        if (tags.length) inner.appendChild(el("div", { class: "disc", text: tags.join(" · ") }));
        p.secoes.forEach(function (s) {
          inner.appendChild(el("div", { class: "disc", style: "margin-top:6px;font-weight:700", text: s[0] }));
          var ol = el("ol", { style: "margin:2px 0;padding-left:18px" });
          s[1].forEach(function (t) { ol.appendChild(el("li", { text: String(t).replace(/^\d+[.)]\s*/, "") })); });
          inner.appendChild(ol);
        });
        if (p.sus) {
          inner.appendChild(el("div", { style: "margin-top:8px;padding:8px 10px;border:1px solid var(--warn);border-radius:8px;background:color-mix(in srgb,var(--warn) 10%,var(--surface))" }, [
            el("b", { style: "color:var(--warn);font-size:12px;text-transform:uppercase;letter-spacing:.05em", text: "E no SUS?" }),
            el("div", { style: "font-size:13.5px;margin-top:4px", text: p.sus }),
            el("div", { class: "disc", style: "margin-top:4px", text: "Sugestão prática — adapte ao protocolo e à disponibilidade real do seu serviço." }),
          ]));
        }
        if (p.rel && p.rel.length) inner.appendChild(el("div", { class: "disc", text: "Síndromes relacionadas: " + p.rel.join(", ") }));
        det.appendChild(inner);
      });
      wrap.appendChild(det);
    });
    wrap.appendChild(el("p", { class: "disc", text: "Fonte: curadoria Dr. Felipe (default-workspace · BOX-01 a BOX-24). Confira disponibilidade de material e protocolo da instituição." }));
    return wrap;
  }

  var done = false;
  function sweep() {
    var box = document.getElementById("psxB-box");
    if (!box) { done = false; return; }
    var alvo = Array.prototype.find.call(box.querySelectorAll(".cd h3"), function (h) { return /Procedimentos — passo a passo/.test(h.textContent); });
    if (!alvo) return;
    var sec = alvo.closest(".cd");
    if (sec && sec.dataset.cur) return;
    var novo = renderCurado();
    if (!novo || !sec) return;
    novo.dataset.cur = "1";
    sec.replaceWith(novo);
    done = true;
  }
  new MutationObserver(function () { try { sweep(); } catch (_) {} }).observe(document.body, { childList: true, subtree: true });
  sweep();
})();
