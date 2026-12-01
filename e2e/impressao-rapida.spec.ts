import { test, expect, type Page } from "@playwright/test";

/* Impressão rápida de plantão (lovable-quickprint.js): Enter no nome do paciente
   aciona o fluxo OFICIAL de "Gerar PDF" do documento ativo — o clique passa por
   todos os portões (safety/identity/documents/needNome/hospItems.erros), que
   continuam intocáveis; o PDF gerado sai com autoPrint e vai para a impressão.
   Cenário 2 garante que o portão de gestação da Fatia 6 segue bloqueando o atalho.
   Padrão das fatias anteriores: HTML do disco (sem guarda de shell), interações
   dentro do dock #ckSlot por eventos reais do elemento. */

async function abrirPrototipo(page: Page) {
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

const noDocumento = (page: Page, fn: () => void) => page.evaluate(fn);

/** Médico pré-cadastrado: o portão de identidade do jsPDF (lovable-identity.js)
    é real e bloqueia qualquer PDF sem nome+CRM no psx.cfg. */
async function medicoCadastrado(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("psx.cfg", JSON.stringify({
      estab: { nome: "Hospital de Teste PS", cnes: "1234567", cidade: "Brasília" },
      sol: { nome: "Dr. Teste Impressão", conselho: "CRM-DF 34266" },
    }));
  });
}

async function escolherCondicao(page: Page, busca: string) {
  await abrirPrototipo(page);
  await page.fill("#homeQ", busca);
  await page.press("#homeQ", "Enter");
  await page.waitForFunction(() => !!(window as any).PSAPP.test.C().proto, null, { timeout: 15_000 });
}

async function abrirDocumento(page: Page, abaTitulo: string, modalTitulo = abaTitulo) {
  const aba = page.locator(`#ckTabs button.t[title="${abaTitulo}"]`);
  for (let tent = 0; tent < 3; tent++) {
    await aba.click();
    const ok = await page
      .waitForFunction(
        (t) =>
          (document.getElementById("modal") as HTMLDialogElement)?.open &&
          document.getElementById("mTitle")?.textContent === t,
        modalTitulo,
        { timeout: 8000 },
      )
      .then(() => true)
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(900); // re-render agendado do cockpit (600 ms)
      return;
    }
  }
  throw new Error("aba não abriu o documento: " + abaTitulo);
}

test("Cenário 1 — nome + Enter no Pedido Interno de Exames (PS): gera pelo fluxo oficial e vai para a impressão", async ({ page }) => {
  test.setTimeout(120_000);
  await medicoCadastrado(page); // portão de identidade do jsPDF é real (sem CRM → bloqueia)
  await escolherCondicao(page, "lombalgia");

  await abrirDocumento(page, "Exames laboratoriais");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  // marca 1 exame (clique real no checkbox do item)
  await noDocumento(page, () => {
    const item = Array.from(document.querySelectorAll("#mBody .exitem")).find((x) => /hemograma/i.test(x.textContent || ""));
    (item?.querySelector("input[type=checkbox]") as HTMLInputElement)?.click();
  });

  // digita o nome no cockpit e pressiona Enter
  await page.fill('#ckPac [data-k="nome"]', "João Impressão Teste");
  await page.press('#ckPac [data-k="nome"]', "Enter");

  // o fluxo oficial gerou (status ok do pdfBar)…
  await page.waitForFunction(
    () => {
      const st = document.querySelector("#mFoot .status");
      return !!(st && /\bok\b/.test(st.className) && /PEDIDO_PS_LAB/i.test(st.textContent || ""));
    },
    null,
    { timeout: 20_000 },
  );
  // …sem nenhum portão travando…
  await expect(page.locator("#psxSafeDlg")).not.toBeVisible({ timeout: 5_000 });
  // …e o PDF rápido foi para a impressão (iframe) ou caiu para abrir em aba
  await page.waitForFunction(
    () => (window as any).PSX_QUICKPRINT?.ultimo?.acao != null,
    null,
    { timeout: 12_000 },
  );
  const acao = await page.evaluate(() => (window as any).PSX_QUICKPRINT.ultimo.acao);
  expect(["iframe", "aba"]).toContain(acao);
});

test("Cenário 2 — nome + Enter na Receita de gestante sem status: portão de gestação continua bloqueando", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "lombalgia");
  await page.locator('#ckPac [data-k="idade"]').fill("31");
  await page.locator('#ckPac [data-k="sexo"]').selectOption("F"); // gestação em branco

  await abrirDocumento(page, "Prescrição ambulatorial");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow").length > 0, null, { timeout: 20_000 });

  // nome digitado no campo "Paciente" DENTRO do modal (injetado pelo redesign)
  await page.waitForFunction(() => !!document.querySelector(".pm-modal-name input"), null, { timeout: 10_000 });
  await noDocumento(page, () => {
    const i = document.querySelector(".pm-modal-name input") as HTMLInputElement;
    i.value = "Maria Impressão";
    i.dispatchEvent(new Event("input", { bubbles: true }));
    i.focus();
  });
  await page.keyboard.press("Enter");

  // o portão de gestação (capture, Fatia 6) decide ANTES de qualquer impressão
  await expect(page.locator("#psxSafeDlg")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#psxSafeDlg")).toContainText(/gestação/i);

  const st = await page.evaluate(() => {
    const el = document.querySelector("#mFoot .status");
    return { classe: el?.className || "", texto: el?.textContent || "", acao: (window as any).PSX_QUICKPRINT?.ultimo?.acao };
  });
  expect(st.classe).not.toMatch(/\bok\b/); // nenhum PDF foi gerado
  expect(st.texto).not.toMatch(/PDF pronto/);
  expect(st.acao).toBeNull(); // nada foi para a impressão
});
