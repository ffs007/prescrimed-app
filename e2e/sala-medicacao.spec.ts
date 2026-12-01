import { test, expect, type Page } from "@playwright/test";

/* Devedor da Fatia 8 — Sala de Medicação (PS) como PADRÃO da Prescrição Hospitalar:
   abre sempre em PS ("Sala de Medicação (PS)" com .on), blocos Dieta/Hidratação/Cuidados
   ocultos ([data-psx-mr] sob #modal.psx-medroom), checkbox "Reavaliar após medicação"
   presente no modo PS; "Observação / Enfermaria" é opt-in (blocos voltam, checkbox sai);
   alternar modo NÃO perde a seleção de medicamentos (C.hosp.sel preservado); trocar de
   condição reseta para PS (casehygiene → PSX_MEDROOM.reset()).
   Padrão das fatias anteriores: HTML do disco (sem guarda de shell), interações por
   eventos reais dentro do dock #ckSlot (cliques de UI não atravessam o dock), esperar
   o re-render agendado do cockpit (900 ms). */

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

async function escolherCondicao(page: Page, busca: string) {
  await abrirPrototipo(page);
  await page.fill("#homeQ", busca);
  await page.press("#homeQ", "Enter");
  await page.waitForFunction(() => !!(window as any).PSAPP.test.C().proto, null, { timeout: 15_000 });
}

/** C.hosp.sel é OBJETO {id: {on: bool}} — conta os marcados */
const contarSelHosp = (page: Page) =>
  page.evaluate(() => {
    const s = (window as any).PSAPP.test.C().hosp.sel || {};
    return Object.values(s).filter((v: any) => v && v.on).length;
  });

async function abrirHospitalar(page: Page) {
  const aba = page.locator('#ckTabs button.t[title="Prescrição hospitalar"]');
  for (let tent = 0; tent < 3; tent++) {
    await aba.click();
    const ok = await page
      .waitForFunction(
        () =>
          (document.getElementById("modal") as HTMLDialogElement)?.open &&
          /hospitalar/i.test(document.getElementById("mTitle")?.textContent || ""),
        null,
        { timeout: 8000 },
      )
      .then(() => true)
      .catch(() => false);
    if (ok) {
      await page.waitForFunction(() => !!document.querySelector("[data-psx-medroom]"), null, { timeout: 10_000 });
      await page.waitForTimeout(900); // re-render agendado do cockpit (600 ms) + estabilização
      return;
    }
  }
  throw new Error("Prescrição hospitalar não abriu");
}

async function marcarItemHosp(page: Page) {
  // .drow só existe dentro de "Medicamentos"; o checkbox exige r.ok (peso/idade).
  // Sob carga da suíte, re-render pode recriar o row: repete até o ESTADO refletir.
  for (let i = 0; i < 6; i++) {
    await noDocumento(page, () => {
      const cbs = document.querySelectorAll("#mBody .drow input[type=checkbox]");
      for (const cb of Array.from(cbs) as HTMLInputElement[]) {
        if (!cb.disabled && !cb.checked) { cb.click(); break; }
      }
    });
    if ((await contarSelHosp(page)) > 0) return;
    await page.waitForTimeout(400);
  }
  throw new Error("nenhum item hospitalar pôde ser marcado (nenhum checkbox habilitado)");
}

test("Cenário 1 — Hospitalar abre em Sala de Medicação (PS) por padrão: blocos de enfermaria ocultos, checkbox Reavaliar presente", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "lombalgia");
  await abrirHospitalar(page);

  const st = await page.evaluate(() => ({
    modo: (window as any).PSX_MEDROOM.modo(),
    psOn: document.querySelector('[data-psx-medroom] button[data-modo="ps"]')?.classList.contains("on"),
    modalClasse: document.getElementById("modal")?.classList.contains("psx-medroom"),
    blocosMr: document.querySelectorAll("#mBody [data-psx-mr]").length,
    blocosVisiveis: Array.from(document.querySelectorAll("#mBody [data-psx-mr]")).filter((b) => getComputedStyle(b as HTMLElement).display !== "none").length,
    reav: !!document.querySelector("[data-psx-mr-reav]"),
  }));
  expect(st.modo).toBe("ps");
  expect(st.psOn).toBe(true);
  expect(st.modalClasse).toBe(true);
  expect(st.blocosMr).toBeGreaterThan(0); // Dieta/Hidratação/Cuidados marcados
  expect(st.blocosVisiveis).toBe(0);      // e NENHUM visível no modo PS
  expect(st.reav).toBe(true);
});

test("Cenário 2 — Reavaliar marcado gera PDF da Sala de Medicação (SALA_MED_PS) pelo fluxo oficial com portões intactos", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    window.localStorage.setItem("psx.cfg", JSON.stringify({
      estab: { nome: "Hospital de Teste PS", cnes: "1234567", cidade: "Brasília" },
      sol: { nome: "Dr. Teste Medroom", conselho: "CRM-DF 34266" },
    }));
  });
  await escolherCondicao(page, "lombalgia");
  await page.evaluate(() => { const c = (window as any).PSAPP.test.C(); c.pac.idade = 41; c.pac.peso = 80; c.pac.sexo = "M"; });
  await abrirHospitalar(page);

  await marcarItemHosp(page); // hospItems.erros não pode estar vazio
  await noDocumento(page, () => {
    const i = document.querySelector("[data-psx-mr-reav] input") as HTMLInputElement;
    i.click();
  });
  await page.waitForFunction(() => (window as any).PSX_MEDROOM.reavaliar() === true, null, { timeout: 5_000 });

  // nome do paciente obrigatório (needNome) — preenche no cockpit
  await page.fill('#ckPac [data-k="nome"]', "Paciente Medroom");
  await page.waitForTimeout(900);

  await noDocumento(page, () => {
    const btn = Array.from(document.querySelectorAll("#mFoot button")).find((b) => b.textContent?.trim() === "Gerar PDF");
    (btn as HTMLButtonElement)?.click();
  });
  await page.waitForFunction(
    () => {
      const st = document.querySelector("#mFoot .status");
      return !!(st && /\bok\b/.test(st.className) && /SALA_MED_PS/i.test(st.textContent || ""));
    },
    null,
    { timeout: 30_000 }, // PDF sob carga da suíte estoura 20 s (isolado é < 5 s)
  );
  const titulo = await page.evaluate(() => document.getElementById("mTitle")?.textContent || "");
  expect(titulo).toMatch(/hospitalar/i); // mTitle permanece o do módulo (título do PDF é interno)

  // portão de identidade/safety não disparou: nenhum diálogo de segurança aberto
  await expect(page.locator("#psxSafeDlg")).not.toBeVisible({ timeout: 3_000 });
});

test("Cenário 3 — Observação/Enfermaria é opt-in: blocos voltam, checkbox sai, PDF volta a PRESCRICAO — sem perder seleção", async ({ page }) => {
  test.setTimeout(150_000); // cenário mais pesado do spec (PDF + 3 trocas de modo)
  await page.addInitScript(() => {
    window.localStorage.setItem("psx.cfg", JSON.stringify({
      estab: { nome: "Hospital de Teste PS", cnes: "1234567", cidade: "Brasília" },
      sol: { nome: "Dr. Teste Medroom", conselho: "CRM-DF 34266" },
    }));
  });
  await escolherCondicao(page, "lombalgia");
  await page.evaluate(() => { const c = (window as any).PSAPP.test.C(); c.pac.idade = 41; c.pac.peso = 80; c.pac.sexo = "M"; });
  await abrirHospitalar(page);
  await marcarItemHosp(page);
  const selAntes = await contarSelHosp(page);
  expect(selAntes).toBeGreaterThan(0);

  await noDocumento(page, () => {
    const b = document.querySelector('[data-psx-medroom] button[data-modo="enf"]') as HTMLButtonElement;
    b.click();
  });
  await page.waitForFunction(() => (window as any).PSX_MEDROOM.modo() === "enf", null, { timeout: 8_000 });
  await page.waitForTimeout(900); // re-render do hospitalar

  const st = await page.evaluate(() => ({
    enfOn: document.querySelector('[data-psx-medroom] button[data-modo="enf"]')?.classList.contains("on"),
    modalClasse: document.getElementById("modal")?.classList.contains("psx-medroom"),
    reav: !!document.querySelector("[data-psx-mr-reav]"),
  }));
  expect(st.enfOn).toBe(true);
  expect(st.modalClasse).toBe(false); // CSS do modo PS desativado → blocos de enfermaria voltam
  expect(st.reav).toBe(false);        // checkbox só existe no modo PS

  /* Assert clínico por ESTADO (o dock do cockpit clona o modal — visibilidade de DOM
     não é assinatura): com dieta preenchida, hospItems() inclui Dieta na ENFERMARIA e
     exclui na SALA DE MEDICAÇÃO (PS). */
  const temDieta = (modo: "ps" | "enf") =>
    page.evaluate((m) => {
      const T = (window as any).PSAPP.test;
      if (m === "ps") (document.querySelector('[data-psx-medroom] button[data-modo="ps"]') as HTMLButtonElement).click();
      else (document.querySelector('[data-psx-medroom] button[data-modo="enf"]') as HTMLButtonElement).click();
      T.C().hosp.dieta = "Dieta livre";
      return T.hospItems().some((x: any) => /dieta livre/i.test(x.text || ""));
    }, modo);
  expect(await temDieta("enf")).toBe(true);   // enfermaria: dieta entra na prescrição
  expect(await temDieta("ps")).toBe(false);   // sala de medicação: dieta NUNCA entra

  const selDepois = await contarSelHosp(page);
  expect(selDepois).toBe(selAntes);           // seleção de medicamentos preservada

  // volta para Enfermaria antes do PDF (o probe de dieta acima terminou em PS)
  await noDocumento(page, () => {
    (document.querySelector('[data-psx-medroom] button[data-modo="enf"]') as HTMLButtonElement).click();
  });
  await page.waitForFunction(() => (window as any).PSX_MEDROOM.modo() === "enf", null, { timeout: 8_000 });
  await page.waitForTimeout(900);

  await page.fill('#ckPac [data-k="nome"]', "Paciente Enfermaria");
  await page.waitForTimeout(900);
  await noDocumento(page, () => {
    const btn = Array.from(document.querySelectorAll("#mFoot button")).find((b) => b.textContent?.trim() === "Gerar PDF");
    (btn as HTMLButtonElement)?.click();
  });
  await page.waitForFunction(
    () => {
      const st = document.querySelector("#mFoot .status");
      return !!(st && /\bok\b/.test(st.className) && /PRESCRICAO/i.test(st.textContent || ""));
    },
    null,
    { timeout: 30_000 },
  );
});

test("Cenário 4 — trocar de condição reseta para Sala de Medicação (PS) (casehygiene → PSX_MEDROOM.reset)", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "lombalgia");
  await abrirHospitalar(page);
  await noDocumento(page, () => {
    (document.querySelector('[data-psx-medroom] button[data-modo="enf"]') as HTMLButtonElement).click();
  });
  await page.waitForFunction(() => (window as any).PSX_MEDROOM.modo() === "enf", null, { timeout: 8_000 });

  await page.waitForFunction(() => (window as any).PSX_MEDROOM.modo() === "enf", null, { timeout: 8_000 });

  // troca de condição pela API oficial (o hygiene assiste a mudança de C.proto)
  await page.evaluate(() => (window as any).PSAPP.test.chooseProto("cefaleia"));
  await page.waitForFunction(() => (window as any).PSAPP.test.C().proto === "cefaleia", null, { timeout: 15_000 });
  await page.waitForFunction(() => (window as any).PSX_MEDROOM.modo() === "ps", null, { timeout: 10_000 });
});
