import { test, expect, type Page } from "@playwright/test";

/* Fatia 7 — Pedido interno de exames do PS (padrão) com APAC preservada como opt-in.
   Furos cobertos: (1) o módulo de exames não exigia nome do paciente (app.js não
   chamava needNome); (2) todo pedido virava laudo APAC incondicionalmente e a APAC
   exige CID que 149 condições ws-* nem têm — o médico de PS era travado pela
   burocracia de regulação; (3) o portão de gestação/radiação da Fatia 6 lia o nome
   do exame de imagem de um mapa {c,n} que nunca existia (PROTO_DB.compPS é array de
   códigos) — cenário 4 + guarda de ECG provam a fronteira corrigida.
   Fluxo real: busca de condição, coluna de paciente do cockpit (#ckPac), abas do
   painel de documentos (#ckTabs), seletor de modo injetado no #mBody e botão Gerar
   PDF do próprio app. O guarda de shell do index.html é removido no teste (HTML
   servido do disco) e interações DENTRO da janela encaixada (#ckSlot) usam eventos
   reais do elemento — ver detalhes em seguranca-portoes.spec.ts. O médico é
   pré-cadastrado via psx.cfg (portão de identidade do lovable-identity é real). */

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

/** Médico e unidade pré-cadastrados: o portão de identidade (jsPDF) é real. */
async function medicoCadastrado(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("psx.cfg", JSON.stringify({
      estab: { nome: "Hospital de Teste PS", cnes: "1234567", cidade: "Brasília", endereco: "", telefone: "" },
      sol: { nome: "Dr. Teste Fatia 7", conselho: "CRM-DF 34266", docTipo: "CNS", docNum: "" },
    }));
  });
}

const noDocumento = (page: Page, fn: () => void) => page.evaluate(fn);

async function escolherCondicao(page: Page, busca: string) {
  await abrirPrototipo(page);
  await page.fill("#homeQ", busca);
  await page.press("#homeQ", "Enter");
  await page.waitForFunction(() => !!(window as any).PSAPP.test.C().proto, null, { timeout: 15_000 });
}

async function paciente(page: Page, opts: { nome?: string; idade?: string; sexo?: "M" | "F"; gestante?: boolean } = {}) {
  if (opts.nome) await page.locator('#ckPac [data-k="nome"]').fill(opts.nome);
  if (opts.idade) await page.locator('#ckPac [data-k="idade"]').fill(opts.idade);
  if (opts.sexo) await page.locator('#ckPac [data-k="sexo"]').selectOption(opts.sexo);
  if (opts.gestante) await page.locator('#ckPac [data-k="gest"]').selectOption("1");
}

/** Aba do painel (#ckTabs title) → modal do app (#mTitle). Os dois nomes DIVERGEM
    para imagem: lovable-documents renomeia o botão da lista para "Outros exames
    complementares", mas o #mTitle segue o rótulo original do MODS. */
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
      /* O cockpit re-renderiza o documento agendado em 600ms após editar sexo/
         idade/peso/alergias/gestação (rerenderDoc → openById), o que recria o
         #mFoot. Esperar essa janela passar antes de interagir evita clicar/l
         num rodapé que será substituído. */
      await page.waitForTimeout(900);
      return;
    }
  }
  throw new Error("aba não abriu o documento: " + abaTitulo);
}

const gerarPdf = (page: Page) =>
  page.evaluate(() => {
    const b = Array.from(document.querySelectorAll("#mFoot button")).find((x) => (x.textContent || "").trim() === "Gerar PDF");
    (b as HTMLElement)?.click();
  });

/** Lê o status do rodapé quando ele CONCLUI (ok/err) — clique → jsPDF leva
    centenas de ms; leitura única pode pegar o status vazio do meio. */
const lerStatus = (page: Page) =>
  page
    .waitForFunction(
      () => {
        const el = document.querySelector("#mFoot .status");
        return el && /\b(err|ok)\b/.test(el.className) ? { texto: el.textContent || "", classe: el.className } : null;
      },
      null,
      { timeout: 20_000, polling: 120 },
    )
    .then((h) => h.jsonValue());

/** Marca um exame pelo texto do rótulo (clique real no checkbox do .exitem). */
const marcarExame = (page: Page, re: string) =>
  page.evaluate((rx) => {
    const re2 = new RegExp(rx, "i");
    const item = Array.from(document.querySelectorAll("#mBody .exitem")).find((x) => re2.test(x.textContent || ""));
    if (!item) throw new Error("exame não encontrado: " + rx);
    (item.querySelector("input[type=checkbox]") as HTMLInputElement).click();
  }, re);

const chipModo = (page: Page, modo: "ps" | "apac") =>
  page.evaluate((m) => {
    const b = document.querySelector(`#mBody [data-psx-xmode] button[data-modo="${m}"]`) as HTMLElement;
    (b as HTMLElement)?.click();
  }, modo);

const estadoModo = (page: Page) =>
  page.evaluate(() => {
    const on = (m: string) => document.querySelector(`#mBody [data-psx-xmode] button[data-modo="${m}"]`)?.classList.contains("on");
    return { ps: on("ps"), apac: on("apac"), seletor: !!document.querySelector("#mBody [data-psx-xmode]") };
  });

/** Visibilidade REAL (computed style) — o dock do #ckSlot recorta o conteúdo e
    engana o hit-testing do Playwright; dentro do recorte usamos o DOM. */
const apacVisivel = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector("#mBody .apac-only");
    if (!el) return null;
    return getComputedStyle(el).display !== "none";
  });

/** CID principal: seta o valor pelo handler real (oninput) — o dock impede o fill. */
const setCid = (page: Page, v: string) =>
  page.evaluate((val) => {
    const i = document.querySelector("#mBody input.mono") as HTMLInputElement;
    i.value = val;
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);

test("Cenário 1 — pedido de exame sem nome do paciente é BLOQUEADO (needNome em exames)", async ({ page }) => {
  test.setTimeout(120_000);
  await medicoCadastrado(page);
  await escolherCondicao(page, "lombalgia");
  await paciente(page, { sexo: "M" }); // nome em branco — de propósito

  await abrirDocumento(page, "Exames laboratoriais");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  await marcarExame(page, "hemograma");
  await gerarPdf(page);

  const st = await lerStatus(page);
  expect(st.classe).toContain("err");
  expect(st.texto).toMatch(/nome do paciente/i);
  expect(st.texto).not.toMatch(/PDF pronto/);
});

test("Cenário 2 — modo PS é o padrão: gera PEDIDO_PS sem CID, sem alerta APAC e sem CNS", async ({ page }) => {
  test.setTimeout(120_000);
  await medicoCadastrado(page);
  await escolherCondicao(page, "lombalgia");
  await paciente(page, { nome: "João PS Teste", sexo: "M" });

  await abrirDocumento(page, "Exames laboratoriais");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  await marcarExame(page, "hemograma");

  // padrão: seletor existe e PS está ligado
  const modo0 = await estadoModo(page);
  expect(modo0.seletor).toBe(true);
  expect(modo0.ps).toBe(true);
  expect(modo0.apac).toBe(false);

  // burocracia APAC oculta no modo PS (alerta exige CNS/nascimento/mãe/endereço…)
  await page.waitForFunction(() => !!document.querySelector("#mBody .apac-only"), null, { timeout: 10_000 });
  expect(await apacVisivel(page)).toBe(false);
  expect(await page.evaluate(() => document.getElementById("modal").classList.contains("psx-ps"))).toBe(true);

  // CID pré-preenchido pela condição → limpado de propósito: PS NÃO pode travar
  await setCid(page, "");
  const cid = await page.evaluate(() => (window as any).PSAPP.test.C().lab.cid || "");
  expect(cid).toBe("");

  await gerarPdf(page);
  const st = (await lerStatus(page)).texto;
  expect(st).toMatch(/PDF pronto: PEDIDO_PS_LAB/i);
  expect(st).not.toMatch(/CID principal/);

  // portões da Fatia 6 intactos: "Revisei este documento" continua presente no rodapé
  await page.waitForFunction(() => !!document.querySelector("#mFoot .review-check"), null, { timeout: 10_000 });
});

test("Cenário 3 — APAC / Regulação é opt-in: reaparece a burocracia e o CID volta a ser exigido, SEM perder os exames", async ({ page }) => {
  test.setTimeout(120_000);
  await medicoCadastrado(page);
  await escolherCondicao(page, "lombalgia");
  await paciente(page, { nome: "João PS Teste", sexo: "M" });

  await abrirDocumento(page, "Exames laboratoriais");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  await marcarExame(page, "hemograma");

  await chipModo(page, "apac");
  const modo1 = await estadoModo(page);
  expect(modo1.apac).toBe(true);
  expect(modo1.ps).toBe(false);

  // exames marcados sobrevivem à troca de modo (contrato lab.sel intacto)
  const sel = await page.evaluate(() => Object.keys((window as any).PSAPP.test.C().lab.sel || {}));
  expect(sel.length).toBe(1);

  // burocracia APAC reaparece (paciente tem só o nome → faltam CNS, nascimento…)
  await page.waitForFunction(() => {
    const el = document.querySelector("#mBody .apac-only");
    return el && getComputedStyle(el).display !== "none";
  }, null, { timeout: 10_000 });
  expect(await page.evaluate(() => document.getElementById("modal").classList.contains("psx-ps"))).toBe(false);

  // CID obrigatório de volta: sem CID, o Gerar PDF trava no ramo APAC
  await setCid(page, "");
  await gerarPdf(page);
  const st = (await lerStatus(page)).texto;
  expect(st).toMatch(/Informe o CID principal/);
  expect(st).not.toMatch(/PDF pronto/);
});

test("Cenário 4 — gestante sem status: Raio-X de tórax em PS MODE TRAVA pelo portão de radiação", async ({ page }) => {
  test.setTimeout(120_000);
  await medicoCadastrado(page);
  await escolherCondicao(page, "lombalgia");
  await paciente(page, { nome: "Maria Fatia 7", idade: "31", sexo: "F" }); // gestação em branco

  await abrirDocumento(page, "Outros exames complementares", "Imagem e outros exames");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  await marcarExame(page, "radiografia de torax");

  // PS continua sendo o modo padrão na aba de imagem
  const modo0 = await estadoModo(page);
  expect(modo0.ps).toBe(true);

  await gerarPdf(page);
  await expect(page.locator("#psxSafeDlg")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#psxSafeDlg")).toContainText(/gestação/i);
});

test("Guarda — ECG (sem radiação ionizante) NÃO dispara o portão de gestação e sai em PS", async ({ page }) => {
  test.setTimeout(120_000);
  await medicoCadastrado(page);
  await escolherCondicao(page, "lombalgia");
  await paciente(page, { nome: "Maria Fatia 7", idade: "31", sexo: "F" }); // sem status de gestação

  await abrirDocumento(page, "Outros exames complementares", "Imagem e outros exames");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .exitem").length > 0, null, { timeout: 20_000 });
  await marcarExame(page, "eletrocardiograma");

  await gerarPdf(page);
  await expect(page.locator("#psxSafeDlg")).not.toBeVisible({ timeout: 10_000 });
  const st = (await lerStatus(page)).texto;
  expect(st).toMatch(/PDF pronto: PEDIDO_PS_/i);
});
