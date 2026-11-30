import { test, expect, type Page } from "@playwright/test";

/* Fatia 6 — Portões de segurança lendo o ESTADO da prescrição (não o DOM).
   T3 (furo confirmado em navegador e aqui): fármaco com alerta de gestação
   marcado na Prescrição Hospitalar + classe recolhida + "Gerar PDF" → o portão
   PRECISA disparar. O furo original (lovable-safety.js:223-228) coletava apenas
   checkboxes visíveis no DOM: com a classe recolhida, o fármaco saía no PDF sem
   gate. T2: needsGest() travava TODO "Gerar PDF" (até hemograma) em mulheres
   10–55 anos; agora só documentos cabíveis (receitas, prescrição hospitalar e
   imagem com radiação ionizante).
   Fluxo real: busca de condição, coluna de paciente do cockpit (#ckPac), abas
   do painel de documentos (#ckTabs) e botão Gerar PDF do próprio app. O guarda
   `<script>if(window.top===window)location.replace("/app")</script>` do
   index.html é removido no teste (interceptação só do HTML) para permitir a
   execução standalone. Interações DENTRO da janela de documento encaixada no
   cockpit (#ckSlot) usam eventos reais do elemento — o dock recorta o conteúdo
   e os elementos fora do recorte são "invisíveis" ao hit-testing do Playwright;
   o listener/handler disparado é exatamente o mesmo do clique do usuário. */

async function abrirPrototipo(page: Page) {
  /* HTML servido do DISCO sem o guarda de shell — nunca passa pela rede:
     imune a service worker, redirect loop e race de rota. Assets, dados,
     scripts e servidor seguem reais via dev server. */
  const fs = await import("node:fs");
  const path = await import("node:path");
  const html = fs
    .readFileSync(path.resolve(process.cwd(), "public/prototype/index.html"), "utf8")
    .replace(/<script>if\(window\.top===window\)location\.replace\("\/app"\)<\/script>/, "");
  await page.route("**/prototype/index.html", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
  );
  await page.goto("/prototype/index.html");
  await page.waitForFunction(() => (window as any).PSAPP?.test);
}

/** Interação real dentro da janela encaixada: dispara o handler do elemento. */
const noDocumento = (page: Page, fn: () => void) => page.evaluate(fn);

async function escolherCondicao(page: Page, busca: string) {
  await abrirPrototipo(page);
  await page.fill("#homeQ", busca);
  await page.press("#homeQ", "Enter");
  await page.waitForFunction(() => !!(window as any).PSAPP.test.C().proto, null, { timeout: 15_000 });
}

/** Paciente real pela coluna do cockpit (#ckPac, data-k = nome·idade·sexo·gest). */
async function pacienteMulher(page: Page, opts: { gestante?: boolean } = {}) {
  await page.locator('#ckPac [data-k="nome"]').fill("Maria Teste Fatia 6");
  await page.locator('#ckPac [data-k="idade"]').fill("31");
  await page.locator('#ckPac [data-k="sexo"]').selectOption("F");
  if (opts.gestante) await page.locator('#ckPac [data-k="gest"]').selectOption("1");
}

/** Aba do painel de documentos → modal do app encaixado com o título esperado. */
async function abrirDocumento(page: Page, titulo: string) {
  const aba = page.locator(`#ckTabs button.t[title="${titulo}"]`);
  for (let tent = 0; tent < 3; tent++) {
    await aba.click();
    const ok = await page
      .waitForFunction(
        (t) =>
          (document.getElementById("modal") as HTMLDialogElement)?.open &&
          document.getElementById("mTitle")?.textContent === t,
        titulo,
        { timeout: 8000 },
      )
      .then(() => true)
      .catch(() => false);
    if (ok) return;
  }
  throw new Error("aba não abriu o documento: " + titulo);
}

/** Clica o "Gerar PDF" real do rodapé — por TEXTO EXATO: o lovable-templates
    injeta "Salvar como modelo" antes dele no #mFoot. */
const gerarPdf = (page: Page) =>
  page.evaluate(() => {
    const b = Array.from(document.querySelectorAll("#mFoot button")).find((x) => (x.textContent || "").trim() === "Gerar PDF");
    (b as HTMLElement)?.click();
  });

test("T3 — gestante: fármaco com alerta marcado na hospitalar dispara o portão MESMO com a classe recolhida", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "lombalgia"); // hospitalar: dipirona_ev (D sem IG) e cetorolaco (AINE)
  await pacienteMulher(page, { gestante: true });

  await abrirDocumento(page, "Prescrição hospitalar");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow").length > 0, null, { timeout: 20_000 });

  // marca a dipirona (evento real no checkbox da linha)
  await noDocumento(page, () => {
    const linha = Array.from(document.querySelectorAll("#mBody .drow")).find((x) => /dipirona/i.test(x.querySelector(".nm")?.textContent || ""));
    (linha?.querySelector("input[type=checkbox]") as HTMLInputElement)?.click();
  });
  const marcado = await page.evaluate(() =>
    Object.entries((window as any).PSAPP.test.C().hosp.sel || {})
      .filter(([, s]: any) => s.on)
      .map(([id]) => id),
  );
  expect(marcado.some((id) => /dipirona/i.test(id))).toBe(true);

  // RECOLHE todas as classes — as checkboxes saem do DOM (cenário exato do furo)
  await noDocumento(page, () => {
    document.querySelectorAll("#mBody button.chip.on").forEach((c) => (c as HTMLElement).click());
  });
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow").length === 0, null, { timeout: 10_000 });
  // o fármaco segue no ESTADO da prescrição hospitalar
  expect(marcado.length).toBeGreaterThan(0);

  await gerarPdf(page);

  // o portão DEVE disparar: diálogo citando o fármaco bloqueado na gestação
  await expect(page.locator("#psxSafeDlg")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#psxSafeDlg")).toContainText(/dipirona/i, { timeout: 5_000 });
  await expect(page.locator("#psxSafeDlg")).toContainText(/gestação/i);
});

test("T2-A — mulher sem status: pedido de LABORATÓRIO não pode travar por gestação", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "lombalgia");
  await pacienteMulher(page); // sexo F, 31 anos, gestação EM BRANCO

  await abrirDocumento(page, "Exames laboratoriais");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  // marca Hemograma (evento real no checkbox do exame)
  await noDocumento(page, () => {
    const ex = Array.from(document.querySelectorAll("#mBody .exitem")).find((x) => /hemograma/i.test(x.textContent || ""));
    (ex?.querySelector("input[type=checkbox]") as HTMLInputElement)?.click();
  });
  // CID principal vem pré-preenchido da condição (app.js:610)
  const cid = await page.evaluate(() => (window as any).PSAPP.test.C().lab.cid || "");
  expect(cid.length).toBeGreaterThan(0);

  await gerarPdf(page);
  // o portão antigo disparava sincronamente no clique; não pode haver diálogo
  await expect(page.locator("#psxSafeDlg")).not.toBeVisible({ timeout: 10_000 });
});

test("T2-B — mulher sem status: Gerar PDF de PRESCRIÇÃO continua travando por gestação", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "lombalgia");
  await pacienteMulher(page); // gestação EM BRANCO — a trava deve permanecer

  await abrirDocumento(page, "Prescrição ambulatorial");
  await gerarPdf(page);

  await expect(page.locator("#psxSafeDlg")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#psxSafeDlg")).toContainText(/gestação/i);
  await expect(page.locator("#psxSafeDlg")).toContainText(/informe o status/i);
});
