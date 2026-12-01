import { test, expect, type Page } from "@playwright/test";

/* Fatia 9 — hierarquia visível de alternativas, antimicrobianos abertos por
   padrão e kit respeitando semPreset. Caso-canário: DPOC exacerbado (ws-resp_13:
   hospitalar com Azitromicina/Levofloxacino/Ceftriaxona em classes de
   antimicrobianos; receita de alta com Amoxicilina+clavulanato, Azitromicina e
   Levofloxacino; 5 classes de manutenção marcadas semPreset).
   Antes: build.mjs não publicava linha/semPreset; app.js:446 abria só as 2
   primeiras classes (57% das classes de antimicrobianos ficavam atrás de chips);
   o kit do rxmodal marcava ids[0] de TODA classe, inclusive as semPreset.
   Padrão das Fatias 6–8: HTML do disco (sem guarda de shell), interações dentro
   do dock #ckSlot por eventos reais, estabilização do re-render de 600 ms. */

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

/** Sem peso/idade o motor não calcula dose e o checkbox da receita fica
    `disabled` (app.js rxRow) — o kit de 1 clique precisa do paciente completo. */
async function pacienteCompleto(page: Page) {
  await page.locator('#ckPac [data-k="idade"]').fill("62");
  await page.locator('#ckPac [data-k="peso"]').fill("70");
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
      // re-render agendado pelo cockpit 600 ms após editar o paciente
      await page.waitForTimeout(900);
      return;
    }
  }
  throw new Error("aba não abriu o documento: " + abaTitulo);
}

test("Cenário 1 — hospitalar no DPOC: classes de antimicrobiano abertas por padrão (Azitromicina, Levofloxacino, Ceftriaxona visíveis sem clique)", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "dpoc");

  await abrirDocumento(page, "Prescrição hospitalar");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow").length > 0, null, { timeout: 20_000 });

  const st = await page.evaluate(() => {
    const chips = Array.from(document.querySelectorAll("#mBody .chips button.chip")).map((c) => ({
      nome: (c.textContent || "").trim(),
      on: c.classList.contains("on"),
    }));
    const nomes = Array.from(document.querySelectorAll("#mBody .drow .nm")).map((n) => (n.textContent || "").trim());
    const achado = (re: string) => nomes.some((n) => new RegExp(re, "i").test(n));
    return {
      chips,
      azitro: achado("azitromicin"),
      levo: achado("levofloxac"),
      ceftriaxona: achado("ceftriaxon"),
    };
  });

  const abx = st.chips.filter((c) => /macrol|fluoroquinolon|cefalosporin|penicilin/i.test(c.nome));
  expect(abx.length).toBeGreaterThanOrEqual(3);
  abx.forEach((c) => expect(c.on, "classe aberta: " + c.nome).toBe(true));
  expect(st.azitro).toBe(true);
  expect(st.levo).toBe(true);
  expect(st.ceftriaxona).toBe(true);
});

test("Cenário 2 — receita de alta no DPOC: 3 antibióticos presentes com selo de hierarquia visível", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "dpoc");

  await abrirDocumento(page, "Prescrição ambulatorial");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow").length > 0, null, { timeout: 20_000 });
  await page.waitForFunction(() => document.querySelectorAll("#mBody .rxm-papel").length > 0, null, { timeout: 15_000 });

  const st = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("#mBody .drow")).map((r) => ({
      nm: ((r.querySelector(".nm") || {}).textContent || "").trim(),
      papel: ((r.querySelector(".rxm-papel") || {}).textContent || "").trim(),
    }));
    const com = (re: string) => rows.filter((x) => new RegExp(re, "i").test(x.nm));
    return {
      amoxi: com("amoxicilin"),
      azitro: com("azitromicin"),
      levo: com("levofloxac"),
      selosL1: rows.filter((x) => x.papel === "1ª linha").length,
      selosAlt: rows.filter((x) => x.papel === "Alternativa").length,
      totalSelos: document.querySelectorAll("#mBody .rxm-papel").length,
    };
  });

  // 3 antibióticos presentes E com selo de 1ª linha (todos são linha:1 no DPOC)
  for (const grupo of [st.amoxi, st.azitro, st.levo]) {
    expect(grupo.length, "antibiótico presente").toBeGreaterThanOrEqual(1);
    expect(grupo.some((x) => x.papel === "1ª linha"), "com selo 1ª linha: " + JSON.stringify(grupo)).toBe(true);
  }
  // a receita inteira tem os dois níveis de selo visíveis
  expect(st.selosL1).toBeGreaterThan(0);
  expect(st.selosAlt).toBeGreaterThan(0);
  expect(st.totalSelos).toBeGreaterThan(3);
});

test("Cenário 3 — kit de 1 clique no DPOC NÃO pré-marca classes semPreset (manutenção fica de fora)", async ({ page }) => {
  test.setTimeout(120_000);
  await escolherCondicao(page, "dpoc");
  await pacienteCompleto(page); // sem peso/idade o checkbox da receita fica disabled

  await abrirDocumento(page, "Prescrição ambulatorial");
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow").length > 0, null, { timeout: 20_000 });

  // coluna esquerda: abrir a seção "Emergência" e selecionar a queixa do DPOC
  await noDocumento(page, () => {
    const sec = Array.from(document.querySelectorAll(".rxm-cats .rxm-sec > button")).find((b) => /emerg/i.test(b.textContent || ""));
    (sec as HTMLElement)?.click();
  });
  await page.waitForFunction(() => Array.from(document.querySelectorAll(".rxm-cats .rxm-cat")).some((b) => /dpoc/i.test(b.textContent || "")), null, { timeout: 10_000 });
  await noDocumento(page, () => {
    const cat = Array.from(document.querySelectorAll(".rxm-cats .rxm-cat")).find((b) => /dpoc/i.test(b.textContent || ""));
    (cat as HTMLElement)?.click();
  });

  // kit aparece na barra própria e é aplicado (clique real do botão)
  await page.waitForFunction(() => !!document.querySelector(".rxm-kit button.use"), null, { timeout: 10_000 });
  await noDocumento(page, () => {
    const b = document.querySelector(".rxm-kit button.use") as HTMLElement;
    b.click();
  });

  // itens realmente adicionados à receita (o motor consome sl.on ao incluir)
  await page.waitForFunction(() => document.querySelectorAll("#mBody .drow.rxm-on").length > 0, null, { timeout: 20_000 });

  const st = await page.evaluate(() => {
    const db = (window as any).PROTO_DB, c = (window as any).PSAPP.test.C();
    const ons = Array.from(document.querySelectorAll("#mBody .drow.rxm-on[data-id]")).map((r) => ({ id: r.dataset.id, cls: r.dataset.cls }));
    const viol = ons.filter((x) => !!(x.cls && db.classes[x.cls] && db.classes[x.cls].semPreset));
    return {
      n: c.rx.itens.length,
      nomes: c.rx.itens.map((i: any) => i.med),
      violNomes: viol.map((x) => db.classes[x.cls].n),
    };
  });

  expect(st.n, "kit incluiu os itens de 1ª linha das classes com preset").toBeGreaterThan(0);
  expect(st.violNomes, "nenhum item de classe semPreset entrou no kit: " + JSON.stringify(st.nomes)).toEqual([]);
  // manutenção do DPOC (tiotrópio, budesonida-formoterol, ipratrópio) e os
  // antimicrobianos semPreset (azitromicina, levofloxacino) ficam FORA do kit
  expect(st.nomes.join(" · ")).not.toMatch(/tiotrópio|tiotropio|budesonida|formoterol|ipratrópio|ipratropio|glicopirr|azitromicin|levofloxac/i);
});
