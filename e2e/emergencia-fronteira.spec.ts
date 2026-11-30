import { test, expect, type Page } from "@playwright/test";

/* P0-1 — Fronteira de paciente: nenhum artefato clínico do paciente anterior pode
   sobreviver à troca de paciente — nem em memória, nem no localStorage persistido.
   O furo original: next() do Modo Emergência (lovable-emergency.js:234) persistia
   psx.case SUJO (limpava chaves que não existem); o watchdog lovable-casehygiene.js
   limpava só a memória; um reload ressuscitava a receita do paciente anterior.
   Fluxo 100% real: atalhos e botões do próprio app, sem mock de estado. */

type Caso = { memoria: number; persistido: number };

/* O index.html do protótipo redireciona janelas "top" para /app (guarda de shell).
   Nos testes o protótipo é a própria janela: o HTML é servido do DISCO sem a
   linha do guarda — imune a service worker/redirect — e o resto (scripts, dados,
   servidor) segue real. */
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
}

const lerCaso = (page: Page): Promise<Caso> =>
  page.evaluate(() => {
    const c = (window as any).PSAPP.test.C();
    const salvo = JSON.parse(localStorage.getItem("psx.case") || "{}");
    return {
      memoria: (c.rx?.itens || []).length,
      persistido: (salvo.rx?.itens || []).length,
    };
  });

/** Receita legítima em andamento, como se o médico tivesse prescrito antes. */
async function sujar(page: Page) {
  await page.evaluate(() => {
    const c = (window as any).PSAPP.test.C();
    c.rx.itens.push({ med: "Dipirona 500 mg", qtd: "20", pos: "1 comprimado 6/6 h se dor" });
    localStorage.setItem("psx.case", JSON.stringify({ ...c, docs: [] }));
  });
}

test("A→B: Alt+N (próximo paciente) não herda a receita do paciente anterior", async ({ page }) => {
  test.setTimeout(90_000);
  page.on("dialog", (d) => d.accept()); // confirm "Nenhuma receita foi emitida…"

  // PACIENTE A — pré-populado no storage do PRÓPRIO módulo (psx.emerg.pac, que o
  // lovable-emergency.js hidrata no load — linha 75: rd(PAC)). addInitScript roda
  // antes de qualquer script da página, então o closure `pac` nasce já com a ficha.
  // (Digitar via teclado aqui é instável: o change de cada campo re-renderiza o
  // grid no drawPac e destrói o input focado no meio da digitação; fill só dispara
  // input, e o módulo só grava no change.)
  await page.addInitScript(() => {
    window.localStorage.setItem("psx.emerg.pac", JSON.stringify({
      nome: "Paciente A", nasc: "", peso: "70", alergias: [],
      renal: false, hepat: false, cardio: false, alergiaRev: true,
    }));
  });

  await abrirPrototipo(page);
  await page.waitForFunction(() => (window as any).PSX_EMERG && (window as any).PSAPP?.test);

  // abre o Modo Emergência pelo atalho real
  await page.keyboard.press("Control+Shift+E");
  await page.waitForSelector("#psxEmerg");

  // quadro clínico: pneumonia → 1º resultado da busca real (PROTO_DB)
  await page.fill("#psxE-q", "pneumonia");
  await page.waitForSelector("#psxE-res li");
  await page.click("#psxE-res li");
  await page.waitForTimeout(450); // deixa o watchdog casehygiene concluir o reset de condição

  // gera a receita de A (fluxo real do módulo) → o motor popula c.rx.itens
  await page.click("button:has-text('Gerar receita')");
  await page.waitForFunction(
    () => (window as any).PSAPP.test.C().rx.itens.length > 0,
    null,
    { timeout: 20_000 }
  );

  // simula o persist de 5 s do próprio módulo (o caso de A gravado no localStorage)
  await page.evaluate(() => {
    const c = (window as any).PSAPP.test.C();
    localStorage.setItem("psx.case", JSON.stringify({ ...c, docs: [] }));
  });

  const antes = await lerCaso(page);
  expect(antes.memoria).toBeGreaterThan(0); // A TEM receita — é a fonte da contaminação
  expect(antes.persistido).toBeGreaterThan(0);

  // FRONTEIRA: Alt+N (atalho real de "próximo paciente"), confirm aceito
  await page.keyboard.press("Alt+n");

  const depois = await lerCaso(page);
  expect(depois.memoria).toBe(0); // memória viva limpa, síncrono no mesmo evento
  expect(depois.persistido).toBe(0); // localStorage RE-PERSISTIDO limpo (o fix)

  // reload não ressuscita a receita de A (era assim que o furo se materializava)
  await page.reload();
  await page.waitForFunction(() => (window as any).PSAPP?.test);
  const posReload = await lerCaso(page);
  expect(posReload.memoria).toBe(0);
  expect(posReload.persistido).toBe(0);
});

test("guarda: abrir o Modo Emergência NÃO apaga a receita em andamento", async ({ page }) => {
  await abrirPrototipo(page);
  await page.waitForFunction(() => (window as any).PSX_EMERG && (window as any).PSAPP?.test);
  await sujar(page); // receita legítima digitada antes de abrir o modo

  await page.keyboard.press("Control+Shift+E"); // abrir muda t0, NÃO o caso → não é fronteira
  await page.waitForSelector("#psxEmerg");

  const c = await lerCaso(page);
  expect(c.memoria).toBe(1); // continua em memória…
  expect(c.persistido).toBe(1); // …e no localStorage — abrir o modo não pode limpar nada
});

test("guarda: trocar de condição no app re-persiste o caso já limpo (reload não ressuscita)", async ({ page }) => {
  await abrirPrototipo(page);
  await page.waitForFunction(() => (window as any).PSAPP?.test);
  await sujar(page);

  // troca de condição pelo caminho real do app (chooseProto)
  await page.evaluate(() => {
    const p = (window as any).PROTO_DB.protocols.find((x: any) => x.id !== "__branco");
    (window as any).PSAPP.pr.choose(p.id);
  });
  // HONESTIDADE DO TESTE: este caminho se auto-cura MESMO SEM o fix — o casehygiene
  // limpa a memória (250 ms) e o save() debounced do app.js (400 ms) re-persiste o caso
  // limpo. Ele é GUARDA DE REGRESSÃO do interplay casehygiene+save, não discriminador
  // do fix. O discriminador do P0-1 é o teste A→B (Alt+N do modo emergência, onde o
  // next() persiste direto, sem o save() debounced).
  await page.waitForTimeout(700);

  const c = await lerCaso(page);
  expect(c.memoria).toBe(0); // casehygiene limpa a memória…
  expect(c.persistido).toBe(0); // …e o localStorage acompanha — sem ressurreição no reload
});