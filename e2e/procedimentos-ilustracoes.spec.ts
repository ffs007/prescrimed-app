import { test, expect, type Page } from "@playwright/test";

/* Fatia 10 — ilustrações dos procedimentos do Box: o front tenta carregar
   /assets/procedimentos/box-NN.webp; se o arquivo ainda não existe no disco,
   cai limpo para o SVG de PSX_PROC_IMAGES (nunca imagem quebrada). Clique abre
   lightbox (fundo escuro + Fechar), Esc fecha — e o Esc NÃO deve fechar o Box
   por baixo (stopPropagation no capture).
   Padrão das fatias anteriores: HTML do disco (sem guarda de shell),
   serviceWorkers bloqueados, espera com poll. */

const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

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

async function abrirProcedimentos(page: Page) {
  await page.waitForFunction(() => !!(window as any).PSX_BOX?.open, null, { timeout: 20_000 });
  await page.evaluate(() => (window as any).PSX_BOX.open("proc"));
  await page.waitForFunction(
    () => /curadoria/.test(document.querySelector("#psxB-box h3")?.textContent || ""),
    null,
    { timeout: 20_000 },
  );
  await page.waitForFunction(
    () => document.querySelectorAll("#psxB-box .proc-fig").length > 0,
    null,
    { timeout: 20_000 },
  );
}

/** Localiza o bloco do BOX-04 pelo nome (lido do PSX_PROCEDURES — sem depender
    de string cravada no teste) e devolve a .proc-fig dele. */
async function figDoBox04(page: Page) {
  const nome04 = await page.evaluate(
    () => (window as any).PSX_PROCEDURES.find((p: any) => p.id === "BOX-04").n,
  );
  const item = page
    .locator("#psxB-box details > div")
    .filter({ has: page.locator("strong", { hasText: nome04 }) })
    .first();
  await item.scrollIntoViewIfNeeded();
  return item.locator(".proc-fig").first();
}

/* Invariante: nenhuma imagem COMPLETA e quebrada (404 que o onerror ainda não trocou).
   <img loading=lazy> fora da tela fica pending (complete=false) para sempre — não é quebrada. */
const nenhumaImagemQuebrada = (page: Page) =>
  page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll("#psxB-box .proc-fig img")).every(
        (im) => !(im as HTMLImageElement).complete || (im as HTMLImageElement).naturalWidth > 0,
      ),
    null,
    { timeout: 20_000 },
  );

test("Cenário 1 — BOX-04 com box-04.webp disponível: <img> carrega, clique abre o lightbox e Esc fecha (sem fechar o Box)", async ({ page }) => {
  test.setTimeout(120_000);
  await abrirPrototipo(page);
  // o .webp "existindo no disco" (a ilustração final entra em lote depois):
  await page.route("**/assets/procedimentos/box-04.webp", (route) =>
    route.fulfill({ contentType: "image/webp", body: PNG_1PX }),
  );
  await abrirProcedimentos(page);

  const fig = await figDoBox04(page);
  await nenhumaImagemQuebrada(page);
  const img = fig.locator("img");
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute("loading", "lazy");
  await expect(img).toHaveAttribute("alt", /Ilustração anatômica — /i);

  await fig.click();
  const lb = page.locator("#psxProcLb");
  await expect(lb).toHaveClass(/\bon\b/, { timeout: 10_000 });
  await expect(lb.locator("button", { hasText: "Fechar" })).toBeVisible();
  await expect(lb.locator(".psx-lb-corpo img")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("psxProcLb")?.classList.contains("on"), null, { timeout: 10_000 });
  // Esc NÃO deve fechar o Box de Emergência por baixo
  await page.waitForFunction(() => !!document.getElementById("psxB-box"), null, { timeout: 5_000 });
});

test("Cenário 2 — BOX-04 sem .webp no disco: fallback limpo para o SVG (nada quebrado), lightbox abre e botão Fechar fecha", async ({ page }) => {
  test.setTimeout(120_000);
  await abrirPrototipo(page); // sem rota para o .webp → dev server 404 → onerror
  await abrirProcedimentos(page);

  const fig = await figDoBox04(page);
  // após o onerror, a figura cai para o SVG autoral e não sobra <img>
  await page.waitForFunction(
    () => {
      const f = document.querySelector("#psxB-box .proc-fig");
      return !!f && !!f.querySelector("svg") && !f.querySelector("img");
    },
    null,
    { timeout: 20_000 },
  );
  await nenhumaImagemQuebrada(page); // e nenhuma outra figura do Box ficou quebrada

  await fig.click();
  const lb = page.locator("#psxProcLb");
  await expect(lb).toHaveClass(/\bon\b/, { timeout: 10_000 });
  await expect(lb.locator(".psx-lb-corpo svg")).toHaveCount(1);

  await lb.locator("button", { hasText: "Fechar" }).click();
  await page.waitForFunction(() => !document.getElementById("psxProcLb")?.classList.contains("on"), null, { timeout: 10_000 });
});

test("Cenário 3 — correções da auditoria: dificuldade em /3 e frase obsoleta do roadmap removida", async ({ page }) => {
  test.setTimeout(120_000);
  await abrirPrototipo(page);
  await abrirProcedimentos(page);

  const texto = await page.evaluate(() => document.querySelector("#psxB-box")?.textContent || "");
  expect(texto).toMatch(/dificuldade [1-3]\/3/); // _schema.json: dificuldade máx = 3
  expect(texto).not.toMatch(/dificuldade \d+\/5/);
  expect(texto).not.toMatch(/fase posterior do roadmap/i);
});
