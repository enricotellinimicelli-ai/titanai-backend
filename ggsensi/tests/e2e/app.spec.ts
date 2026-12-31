import { expect, test, type Page } from "@playwright/test";

const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) list.push(m.text()); });
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

const values = { general: 175, redDot: 168, scope2x: 156, scope4x: 140, sniper: 90, freeLook: 100 };
const next = (p: Page) => p.getByRole("button", { name: "Continuar" }).click();
const draft = (p: Page, data: object, step = 6) => p.addInitScript(([d, s]) => { if (!localStorage.getItem("gg.draft")) localStorage.setItem("gg.draft", JSON.stringify({ step: s, data: d })); }, [data, step] as const);
const g55 = { platform: "android", device: { brand: "Motorola", model: "Moto G55 5G" }, player: { drag: "short", mode: "cs" }, current: values, weapons: [{ id: "ump" }, { id: "xm8" }, { id: "m1014" }], priority: "ump" };
async function generate(p: Page, data: object = g55) {
  await draft(p, data);
  await p.goto("/gerar");
  await p.getByRole("button", { name: "GERAR SENSIBILIDADE" }).click();
  await expect(p.getByRole("heading", { name: "Sua sensibilidade está pronta." })).toBeVisible();
}
const value = (p: Page, c: string) => p.getByTestId(`value-${c}`);

test("cenário 1: Moto G55 pelo assistente completo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "GERAR MINHA SENSI" }).click();
  await page.getByRole("radio", { name: "Android" }).click();
  await next(page);
  await page.getByLabel("Buscar modelo").fill("g55");
  await page.getByRole("button", { name: /Moto G55 5G/ }).click();
  await next(page); await next(page);
  await page.getByRole("radiogroup", { name: "Tipo de puxada" }).getByRole("radio", { name: "Curta" }).click();
  await page.getByRole("radio", { name: "Contra Squad" }).click();
  await next(page);
  await page.getByRole("radio", { name: "Sei minha sensi", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Geral" }).fill("175");
  await next(page);
  for (const w of ["UMP", "XM8", "M1014"]) await page.getByRole("button", { name: new RegExp(`^${w} `) }).click();
  await expect(page.getByText("3/5")).toBeVisible();
  await next(page);
  await page.getByRole("button", { name: "GERAR SENSIBILIDADE" }).click();
  await expect(value(page, "general")).toHaveText("175");
  await expect(page.getByText("Ponto de partida", { exact: true })).toBeVisible();
});
test("cenário 2: iPhone não mostra campos de Android", async ({ page }) => {
  await draft(page, { platform: "iphone" }, 2);
  await page.goto("/gerar");
  await expect(page.getByText("Taxa de atualização da tela")).toBeVisible();
  await expect(page.getByText("Densidade do Android")).toHaveCount(0);
});
test("cenário 3: emulador trata o mouse em separado", async ({ page }) => {
  await generate(page, { ...g55, platform: "emulator", device: {}, emulator: { mouseDpi: 800, sensX: 1.5 }, weapons: [{ id: "mp40" }, { id: "woodpecker" }], priority: "mp40" });
  await expect(page.getByText(/DPI efetivo .*: 1200/)).toBeVisible();
});
test("exemplo do pedido: três armas numa frase, modo local identificado", async ({ page }) => {
  await generate(page);
  await page.getByRole("button", { name: "MINHA SENSI NÃO FICOU BOA" }).click();
  await expect(page.getByText(/Modo local ativo/)).toBeVisible();
  await page.getByLabel("Descreva o que está dando errado.").fill("Minha UMP está grudando no peito, a XM8 está passando da cabeça e a M1014 está boa.");
  await page.getByRole("button", { name: "Analisar problema" }).click();
  await expect(page.getByText(/regras locais/).first()).toBeVisible();
  await page.getByRole("button", { name: "Aplicar ajuste" }).click();
  await expect(value(page, "scope2x")).toHaveText("152");
  await expect(value(page, "redDot")).toHaveText("168");
  expect(Number(await value(page, "general").textContent())).toBeGreaterThan(175);
  await page.getByRole("button", { name: "Desfazer alteração" }).click();
  await expect(value(page, "scope2x")).toHaveText("156");
});
test("calibração registra a sessão e sobe até 8 pontos", async ({ page }) => {
  await generate(page);
  await page.getByRole("link", { name: "Calibrar com testes" }).click();
  await page.getByLabel("Abaixo da cabeça", { exact: true }).fill("20");
  await page.getByRole("button", { name: "Avaliar sessão" }).click();
  await page.getByRole("button", { name: "Aplicar ajuste" }).click();
  await expect(value(page, "general")).toHaveText("183");
  await page.goto("/historico");
  await expect(page.getByText("Evolução dos acertos")).toBeVisible();
});
test("cenário 10: valores inválidos bloqueiam a etapa", async ({ page }) => {
  await draft(page, { platform: "android" }, 2);
  await page.goto("/gerar");
  await page.getByLabel(/FPS no jogo/).fill("-5");
  await expect(page.getByText("Use um valor de 15 a 240.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled();
});
test("cenário 15: limite diário não bloqueia histórico nem ajustes", async ({ page }) => {
  await draft(page, g55);
  for (let i = 0; i < 5; i++) { await page.goto("/gerar"); await page.getByRole("button", { name: "GERAR SENSIBILIDADE" }).click(); await page.waitForURL(/resultados/); }
  await page.goto("/gerar");
  await page.getByRole("button", { name: "GERAR SENSIBILIDADE" }).click();
  await expect(page.getByText(/Você usou todas as gerações de hoje/)).toBeVisible();
  await page.goto("/historico");
  await page.getByRole("checkbox").nth(0).check(); await page.getByRole("checkbox").nth(1).check();
  await expect(page.getByRole("heading", { name: "Comparação" })).toBeVisible();
  await page.getByRole("link", { name: "Abrir" }).first().click();
  await expect(page.getByRole("button", { name: "MINHA SENSI NÃO FICOU BOA" })).toBeEnabled();
});
test("ajuda na calibragem mexe só na arma com problema", async ({ page }) => {
  await generate(page);
  await page.goto("/calibrar");
  await page.getByLabel("Conte como a mira está").fill("a ump tá ótima a sensi, mas a xm8 tá indo muito pra cima, oq fzr?");
  await page.getByRole("button", { name: "O que eu faço?" }).click();
  await expect(page.getByText("Entendi assim:")).toBeVisible();
  await expect(page.getByText(/teste 20 tiros com XM8/)).toBeVisible();
  await page.getByRole("button", { name: "Aplicar ajuste" }).click();
  await expect(page).toHaveURL(/resultados\?id=/);
});
test("detecta o aparelho e preenche os campos", async ({ browser }) => {
  const c = await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 14; moto g55 5G Build/U3UT34) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36", viewport: { width: 412, height: 800 }, screen: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, locale: "pt-BR" });
  const page = await c.newPage();
  await page.goto("/gerar");
  await page.getByRole("radio", { name: "Android" }).click();
  await next(page);
  await expect(page.getByText("Motorola Moto G55 5G", { exact: true })).toBeVisible();
  await expect(page.getByText("6.49″", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Modelo", { exact: true })).toHaveValue("Moto G55 5G");
  await next(page);
  await expect(page.getByLabel(/^Resolução/)).toHaveValue("2400x1080");
  await c.close();
});
test("mede as polegadas com um cartão quando o modelo não tem ficha", async ({ browser }) => {
  const c = await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36", viewport: { width: 384, height: 700 }, screen: { width: 384, height: 832 }, deviceScaleFactor: 2.8125, isMobile: true, hasTouch: true, locale: "pt-BR" });
  const page = await c.newPage();
  await page.goto("/gerar");
  await page.getByRole("radio", { name: "Android" }).click();
  await next(page);
  await expect(page.getByText("Samsung Galaxy A54 5G", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Medir as polegadas com um cartão" }).click();
  await page.getByRole("slider", { name: "Largura do cartão" }).fill("305");
  await page.getByRole("button", { name: "Usar 6.4 polegadas" }).click();
  await expect(page.getByText("6.4″", { exact: true })).toBeVisible();
  await c.close();
});
test("início não alarga a página em tela de 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
test("calibra direto, informando os seis valores, sem gastar geração", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Você possui 5 gerações disponíveis hoje.")).toBeVisible();
  await page.getByRole("link", { name: "CALIBRAR SENSI ATUAL" }).click();
  const start = page.getByRole("button", { name: "COMEÇAR A CALIBRAR" });
  await expect(start).toBeDisabled();
  for (const [name, v] of [["Geral", 170], ["Ponto vermelho", 160], ["Mira 2x", 150], ["Mira 4x", 140], ["Mira AWM", 90], ["Olhadinha", 100]] as const) await page.getByRole("spinbutton", { name }).fill(String(v));
  await page.getByRole("button", { name: "UMP", exact: true }).click();
  await start.click();
  await expect(page.getByRole("button", { name: "Avaliar sessão" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Sem mira · 170/ })).toBeVisible();
  await expect(page.getByRole("radio", { name: /AWM/ })).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByText("Você possui 5 gerações disponíveis hoje.")).toBeVisible();
});
test("menu lateral abre, navega e fecha com Esc", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "HUD inteligente" }).click();
  await expect(page).toHaveURL(/\/hud/);
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
});
test("assistente sem IA usa regras locais e diz isso", async ({ page }) => {
  await generate(page);
  await page.goto("/assistente");
  await expect(page.getByText(/Modo local ativo/)).toBeVisible();
  await page.getByLabel("Escreva sua mensagem").fill("a UMP fica no peito");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByRole("log").getByText("Regras locais")).toBeVisible();
  await page.getByRole("button", { name: "Aplicar ajuste" }).click();
  await expect(page.getByText(/Ajuste salvo/)).toBeVisible();
});
test("Gegê acompanha as páginas, fala e abre a conversa", async ({ page }) => {
  await generate(page);
  await page.goto("/ajuda");
  await expect(page.getByText("Errou o capa de novo?")).toBeVisible();
  await page.getByRole("button", { name: "Silenciar o Gegê" }).click();
  await expect(page.getByText("Errou o capa de novo?")).toBeHidden();
  await page.getByRole("button", { name: "Falar com o Gegê" }).click();
  const chat = page.getByRole("dialog", { name: "Conversa com o Gegê" });
  await chat.getByLabel("Escreva sua mensagem").fill("a UMP fica no peito");
  await chat.getByRole("button", { name: "Enviar" }).click();
  await expect(chat.getByRole("log").getByText("Regras locais")).toBeVisible();
  await chat.getByRole("button", { name: "Aplicar ajuste" }).click();
  await expect(chat.getByText(/Ajuste salvo/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(chat).toBeHidden();
  // Out of the way where the finger works on the screen, and on the chat page itself.
  for (const r of ["/teste", "/hud", "/assistente"]) { await page.goto(r); await expect(page.locator("h1")).toBeVisible(); await expect(page.getByRole("button", { name: "Falar com o Gegê" })).toHaveCount(0); }
});
test("teste de puxada mede gestos reais", async ({ page }) => {
  await page.goto("/teste");
  await page.getByRole("radio", { name: "Rápido: 5" }).click();
  const area = page.getByRole("application");
  await area.scrollIntoViewIfNeeded();
  const b = (await area.boundingBox())!;
  for (let i = 0; i < 5; i++) {
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.72); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.3, { steps: 8 }); await page.mouse.up();
  }
  await expect(page.getByText("Movimento consistente")).toBeVisible();
  await expect(page.getByText("Puxada média")).toBeVisible();
});
test("link compartilhado e exportação/importação", async ({ page }) => {
  await generate(page);
  await page.getByRole("button", { name: "Copiar link" }).click();
  await expect(page.getByText("Link copiado.")).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "Imagem Stories" }).click();
  expect((await png).suggestedFilename()).toBe("ggsensi-story.png");
  await page.goto("/historico");
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar" }).click();
  const file = await (await dl).path();
  await page.getByLabel("Importar").last().setInputFiles(file);
  await expect(page.getByText("1 configuração(ões) importada(s).")).toBeVisible();
  await page.getByLabel("Importar").last().setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"app":"ggsensi","version":1,"configs":[{"id":"x"}]}') });
  await expect(page.getByText(/Arquivo inválido/)).toBeVisible();
  await page.goto(url);
  await expect(page.getByText("Sensi compartilhada")).toBeVisible();
  await expect(page.getByText("175")).toBeVisible();
});
test("editor de HUD arrasta e salva", async ({ page }) => {
  await page.goto("/hud");
  const jump = page.getByRole("button", { name: /^Pular/ });
  await jump.scrollIntoViewIfNeeded();
  const a = (await jump.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(a.x - 80, a.y, { steps: 5 }); await page.mouse.up();
  await page.getByRole("button", { name: "Salvar layout" }).click();
  const name = await jump.getAttribute("aria-label");
  await page.reload();
  await expect(page.getByRole("button", { name: name! })).toBeVisible();
});
test("idioma muda e persiste", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Idioma").selectOption("en");
  await expect(page.getByRole("heading", { name: "Find your ideal sensitivity." })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
test("a chave da IA não chega ao navegador", async ({ page, request }) => {
  await page.goto("/assistente");
  const srcs = await page.locator("script[src]").evaluateAll((s) => s.map((x) => (x as HTMLScriptElement).src));
  for (const s of srcs) expect(await (await request.get(s)).text()).not.toMatch(/XAI_API_KEY|api\.x\.ai|api\.grok\.com|GROQ_API_KEY|api\.groq\.com/);
});
const ROUTES = ["/", "/gerar", "/resultados", "/calibrar", "/teste", "/historico", "/hud", "/performance", "/assistente", "/comunidade", "/ranking", "/perfil", "/painel", "/configuracoes", "/metodologia", "/ajuda", "/privacidade", "/termos", "/s"];
for (const width of [320, 412, 768, 1366]) test(`sem rolagem horizontal em ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await generate(page);
  for (const r of ROUTES) {
    await page.goto(r);
    await expect(page.locator("h1, h2").first()).toBeVisible();
    // body clips overflow, so look for elements that cross the edge instead.
    const wide = await page.evaluate(() => [...document.querySelectorAll("main button, main a, main input, main select, main p, main h1, main h2, main dd, main label, header *, nav a")].filter((e) => !e.closest(".overflow-x-auto, .sr-only") && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 120)));
    expect(wide, r).toEqual([]);
  }
});
test.describe("PWA", () => {
  test.use({ serviceWorkers: "allow" });
  test("cenário 9: offline, gera e calibra", async ({ page, context }) => {
    await draft(page, g55);
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.goto("/gerar");
    await expect(page.getByText(/Sem internet/)).toBeVisible();
    await page.getByRole("button", { name: "GERAR SENSIBILIDADE" }).click();
    await expect(value(page, "general")).toHaveText("175");
    await page.goto("/calibrar");
    await expect(page.getByText("Arma testada")).toBeVisible();
    errors.set(page, errors.get(page)!.filter((e) => !/fetch|network|RSC/i.test(e)));
  });
});
