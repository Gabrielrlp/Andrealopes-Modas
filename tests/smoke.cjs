/**
 * Testes de fumaça da landing page (Playwright + Chromium).
 * Roda com: npm test   (ou: node tests/smoke.cjs)
 *
 * Verifica, em celular, tablet e desktop:
 *  - zero erros de console / violações de CSP / exceções
 *  - cabeçalhos de segurança servidos
 *  - sem rolagem horizontal, imagens e fontes carregadas
 *  - todos os links de WhatsApp apontam para o número certo e com mensagem
 *  - links externos com target _blank + rel noopener noreferrer
 *  - âncoras internas existem
 *  - vitrine, filtros, ficha da peça, formulário, etiqueta e barra fixa
 *  - entrada maliciosa não vira HTML nem quebra a mensagem
 */
const { chromium, devices } = require('playwright');
const { createServer } = require('./serve.cjs');

const PHONE = '5534988572521';
const PORT = 4321 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHOTS = process.env.SHOTS_DIR || '';

let failures = 0;
let passes = 0;
function check(cond, label, extra = '') {
  if (cond) { passes += 1; console.log(`  ✓ ${label}`); }
  else { failures += 1; console.error(`  ✗ ${label}${extra ? ` — ${extra}` : ''}`); }
}

const VIEWPORTS = [
  ['iPhone SE', { ...devices['iPhone SE'] }],
  ['Pixel 7', { ...devices['Pixel 7'] }],
  ['Galaxy S9+', { ...devices['Galaxy S9+'] }],
  ['iPad Mini', { ...devices['iPad Mini'] }],
  ['Desktop 1366', { viewport: { width: 1366, height: 768 } }],
  ['Desktop 1920', { viewport: { width: 1920, height: 1080 } }],
];

async function openPage(browser, opts) {
  const ctx = await browser.newContext({ ...opts, deviceScaleFactor: opts.deviceScaleFactor || 1 });
  // intercepta window.open para registrar a URL sem abrir aba real
  await ctx.addInitScript(() => {
    window.__opened = [];
    window.open = (url) => { window.__opened.push(String(url)); return null; };
  });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  // nunca sair para a internet durante o teste
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  const response = await page.goto(BASE, { waitUntil: 'networkidle' });
  return { ctx, page, problems, response };
}

async function revealAll(page) {
  await page.evaluate(() => document.querySelectorAll('.reveal').forEach((n) => n.classList.add('is-in')));
  await page.waitForTimeout(950);
}

function decodeWa(href) {
  const url = new URL(href);
  return { host: url.host, path: url.pathname, text: url.searchParams.get('text') || '' };
}

async function layoutChecks(browser, name, opts) {
  console.log(`\n▸ Layout · ${name}`);
  const { ctx, page, problems } = await openPage(browser, opts);
  await revealAll(page);

  // rola a página inteira para disparar lazy-load e observers
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');

  const overflow = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const offenders = [];
    for (const n of document.querySelectorAll('body *')) {
      if (n.closest('.ribbon, .shelf, .sprite, dialog, .dock')) continue;
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > vw + 1 || r.left < -1)) offenders.push(`${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]} (${Math.round(r.left)}→${Math.round(r.right)})`);
    }
    return { scroll: document.documentElement.scrollWidth, vw, offenders: offenders.slice(0, 6) };
  });
  check(overflow.scroll <= overflow.vw, 'sem rolagem horizontal', JSON.stringify(overflow));
  check(overflow.offenders.length === 0, 'nenhum elemento vaza da tela', overflow.offenders.join(', '));

  const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc, ok: i.complete && i.naturalWidth > 0 })));
  check(imgs.length > 0 && imgs.every((i) => i.ok), `todas as imagens carregaram (${imgs.length})`, imgs.filter((i) => !i.ok).map((i) => i.src).join(', '));

  const fonts = await page.evaluate(async () => { await document.fonts.ready; return ['Cormorant Garamond', 'Jost'].map((f) => document.fonts.check(`16px "${f}"`)); });
  check(fonts.every(Boolean), 'fontes locais carregadas');

  const tapTargets = await page.evaluate(() => {
    const small = [];
    for (const n of document.querySelectorAll('a.btn, button, .chip span, .filter')) {
      const r = n.getBoundingClientRect();
      if (r.width && r.height && r.height < 40 && !n.closest('.sprite')) small.push(`${n.tagName}.${n.className} ${Math.round(r.height)}px`);
    }
    return small;
  });
  if (opts.isMobile) check(tapTargets.length === 0, 'alvos de toque com ≥ 40px', tapTargets.join(', '));

  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name.replace(/\W+/g, '-')}.png`, fullPage: true });
  check(problems.length === 0, 'console limpo (sem erros/CSP)', problems.join(' | '));
  await ctx.close();
}

async function behaviourChecks(browser) {
  console.log('\n▸ Segurança e links');
  const { ctx, page, problems, response } = await openPage(browser, { ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const h = response.headers();
  check(/default-src 'none'/.test(h['content-security-policy'] || ''), 'cabeçalho CSP restritivo');
  check(/frame-ancestors 'none'/.test(h['content-security-policy'] || ''), 'bloqueio de iframe (frame-ancestors)');
  check(/require-trusted-types-for 'script'/.test(h['content-security-policy'] || ''), 'Trusted Types exigido');
  check(h['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options');
  check(h['x-frame-options'] === 'DENY', 'X-Frame-Options');
  check(/max-age=\d{7,}/.test(h['strict-transport-security'] || ''), 'HSTS');
  check(!!h['permissions-policy'] && !!h['referrer-policy'] && h['cross-origin-opener-policy'] === 'same-origin', 'Permissions/Referrer/COOP');

  const injected = await page.evaluate(() => {
    try { document.body.insertAdjacentHTML('beforeend', '<img src=x>'); return 'permitido'; } catch (e) { return e.name; }
  });
  check(injected === 'TypeError', 'Trusted Types bloqueia HTML injetado via string', injected);
  const inlineScript = await page.evaluate(() => {
    window.__pwned = false;
    const s = document.createElement('script');
    try { s.textContent = 'window.__pwned = true'; document.body.append(s); } catch { /* bloqueado pelos Trusted Types */ }
    return window.__pwned;
  });
  check(inlineScript === false, 'script inline bloqueado pela CSP');
  // as duas tentativas acima geram avisos de bloqueio esperados; a partir daqui o console tem que ficar limpo
  await page.waitForTimeout(100);
  const expectedBlocks = problems.length;
  check(problems.every((p) => /Trusted(HTML|Script)/.test(p)), 'navegador registrou os bloqueios (prova de que a proteção está ativa)');

  const links = await page.$$eval('a[href]', (as) => as.map((a) => ({ href: a.href, raw: a.getAttribute('href'), target: a.target, rel: a.rel, text: a.textContent.trim().slice(0, 40) })));
  const wa = links.filter((l) => l.href.startsWith('https://wa.me/'));
  check(wa.length >= 12, `links de WhatsApp presentes (${wa.length})`);
  check(wa.every((l) => decodeWa(l.href).path === `/${PHONE}`), 'todos os links de WhatsApp vão para (34) 98857-2521');
  check(wa.every((l) => decodeWa(l.href).text.length > 15), 'todos os links de WhatsApp levam mensagem pronta', wa.filter((l) => decodeWa(l.href).text.length <= 15).map((l) => l.text).join(', '));
  const external = links.filter((l) => /^https?:/.test(l.raw || ''));
  check(external.every((l) => l.target === '_blank' && /noopener/.test(l.rel) && /noreferrer/.test(l.rel)), 'links externos com _blank + noopener noreferrer',
    external.filter((l) => !(l.target === '_blank' && /noopener/.test(l.rel))).map((l) => l.text).join(', '));
  check(external.every((l) => /^https:\/\/(wa\.me|www\.instagram\.com)\//.test(l.raw)), 'só existem links externos para WhatsApp e Instagram');
  const ig = links.filter((l) => l.href.includes('instagram.com'));
  check(ig.length >= 3 && ig.every((l) => l.href === 'https://www.instagram.com/andrealopesstore/'), 'links do Instagram corretos');

  const anchors = links.filter((l) => (l.raw || '').startsWith('#')).map((l) => l.raw);
  const missing = await page.evaluate((ids) => ids.filter((id) => !document.getElementById(id.slice(1))), [...new Set(anchors)]);
  check(missing.length === 0, `âncoras internas existem (${new Set(anchors).size})`, missing.join(', '));

  console.log('\n▸ Navegação');
  await page.click('a.btn--line[href="#vitrine"]');
  await page.waitForTimeout(900);
  const vitrineTop = await page.evaluate(() => document.getElementById('vitrine').getBoundingClientRect().top);
  check(Math.abs(vitrineTop) < 140, '"Ver a vitrine" rola até a vitrine', String(vitrineTop));
  const dockOn = await page.evaluate(() => document.getElementById('dock').classList.contains('is-on'));
  check(dockOn, 'barra fixa do WhatsApp aparece após o topo');
  check(await page.evaluate(() => document.getElementById('topo').classList.contains('is-scrolled')), 'cabeçalho muda ao rolar');

  console.log('\n▸ Vitrine e filtros');
  const total = await page.$$eval('#shelf .card:not(.card--ask)', (c) => c.length);
  check(total === 2, `vitrine renderizada a partir dos dados (${total} peças)`);
  await page.click('#filters [data-filter="Saias"]');
  const visibleSaias = await page.$$eval('#shelf .card:not(.card--ask)', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.cat));
  check(visibleSaias.length === 1 && visibleSaias[0] === 'Saias', 'filtro "Saias" mostra só saias');
  check(await page.getAttribute('#filters [data-filter="Saias"]', 'aria-pressed') === 'true', 'filtro marca aria-pressed');
  await page.click('#filters [data-filter="*"]');
  check(await page.$$eval('#shelf .card', (cs) => cs.every((c) => !c.hidden)), 'filtro "Tudo" volta a mostrar tudo');

  console.log('\n▸ Ficha da peça');
  await page.click('#shelf [data-open-product="blusa-assimetrica"]');
  await page.waitForSelector('#sheet[open]');
  check(await page.evaluate(() => document.getElementById('sheet').open), 'ficha abre ao tocar em "Quero provar"');
  check(await page.evaluate(() => document.documentElement.classList.contains('is-locked')), 'rolagem do fundo travada com a ficha aberta');
  check((await page.textContent('#sheet-title')) === 'Blusa assimétrica', 'ficha mostra a peça certa');
  check(await page.$$eval('#sheet .color', (c) => c.length) === 4, 'ficha lista as 4 cores');
  // sem tamanho: bloqueia e avisa
  await page.click('#sheet-cta');
  check((await page.textContent('#sheet .sheet__error')).includes('tamanho'), 'sem tamanho, a ficha pede o tamanho');
  await page.click('#sheet .color:nth-child(2)');
  await page.click('#sheet .chip:has(input[value="M"])');
  await page.click('#sheet .chip:has(input[value="Provar na loja"])');
  const sheetMsg = decodeWa(await page.getAttribute('#sheet-cta', 'href'));
  check(sheetMsg.path === `/${PHONE}`, 'botão da ficha aponta para o WhatsApp da loja');
  check(sheetMsg.text.includes('Blusa assimétrica') && sheetMsg.text.includes('Cor: Dourado') && sheetMsg.text.includes('Tamanho: M') && sheetMsg.text.includes('provar na loja'),
    'mensagem da ficha leva peça, cor, tamanho e preferência', sheetMsg.text);
  check((await page.textContent('#sheet legend output')) === 'Dourado', 'cor escolhida aparece na ficha');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check(!(await page.evaluate(() => document.getElementById('sheet').open)), 'Esc fecha a ficha');
  check(!(await page.evaluate(() => document.documentElement.classList.contains('is-locked'))), 'rolagem liberada ao fechar');

  await page.click('.feature [data-open-product="blusa-assimetrica"]');
  await page.waitForSelector('#sheet[open]');
  check(true, '"Garanta já a sua!" abre a ficha da blusa');
  await page.click('#sheet-close');
  await page.waitForTimeout(150);
  check(!(await page.evaluate(() => document.getElementById('sheet').open)), 'botão X fecha a ficha');

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('.hangtag');
  await page.waitForSelector('#sheet[open]');
  check((await page.textContent('#sheet-title')) === 'Saia midi plissada', 'etiqueta do topo abre a ficha da saia');
  await page.mouse.click(5, 5); // backdrop
  await page.waitForTimeout(150);
  check(!(await page.evaluate(() => document.getElementById('sheet').open)), 'tocar fora fecha a ficha');

  console.log('\n▸ Categorias');
  const cats = await page.$$eval('#index-list a', (as) => as.map((a) => new URL(a.href).searchParams.get('text')));
  check(cats.length === 6 && cats.every((t, i) => t.includes(['calças', 'shorts', 'blusas', 'tops', 'vestidos', 'saias'][i])), 'cada categoria abre o WhatsApp com a categoria certa');

  console.log('\n▸ Formulário');
  await page.locator('#lead-form').scrollIntoViewIfNeeded();
  await page.click('#lead-form button[type="submit"]');
  check((await page.textContent('#e-nome')).length > 0, 'nome vazio mostra erro');
  check((await page.textContent('#e-tamanho')).length > 0, 'tamanho vazio mostra erro');
  check(await page.evaluate(() => document.activeElement?.id === 'f-nome'), 'foco vai para o primeiro campo com erro');
  check((await page.evaluate(() => window.__opened.length)) === 0, 'formulário inválido não abre o WhatsApp');

  await page.fill('#f-nome', '<img src=x onerror=alert(1)>');
  await page.click('#lead-form .chip:has(input[value="G"])');
  await page.click('#lead-form button[type="submit"]');
  check((await page.textContent('#e-nome')).includes('letras'), 'nome com código é recusado');
  check((await page.evaluate(() => window.__opened.length)) === 0, 'nada é enviado com nome inválido');

  await page.fill('#f-nome', 'Ana Júlia');
  await page.click('#lead-form .chip:has(input[value="Vestidos"])');
  await page.click('#lead-form .chip:has(input[value="Blusas"])');
  await page.selectOption('#f-ocasiao', 'Festa ou evento');
  await page.fill('#f-recado', 'Vestido *longo* para\u202E casamento <b>em março</b>\n\n\n\nobrigada');
  const typed = await page.evaluate(() => Array.from(document.getElementById('f-recado').value).length);
  check((await page.textContent('#c-recado')) === `${typed}/280`, 'contador de caracteres do recado funciona');
  // valor forjado no DOM deve ser ignorado
  await page.evaluate(() => { const o = document.createElement('option'); o.value = 'HACK'; o.textContent = 'HACK'; document.getElementById('f-ocasiao').append(o); });
  await page.selectOption('#f-ocasiao', 'HACK');
  await page.click('#lead-form button[type="submit"]');
  const opened = await page.evaluate(() => window.__opened);
  check(opened.length === 1, 'formulário válido abre o WhatsApp uma vez');
  const formMsg = decodeWa(opened[0] || 'https://x/');
  check(formMsg.path === `/${PHONE}`, 'formulário envia para o número da loja');
  check(formMsg.text.includes('Ana Júlia') && formMsg.text.includes('Tamanho: G') && formMsg.text.includes('Blusas, Vestidos') && formMsg.text.includes('levar no condicional'),
    'mensagem do formulário traz nome, tamanho, peças e preferência', formMsg.text);
  check(!formMsg.text.includes('HACK'), 'valor forjado de ocasião é descartado');
  check(!/[*\u202E]/.test(formMsg.text) && !/\n{3,}/.test(formMsg.text), 'recado limpo (sem formatação forçada, bidi ou quebras em excesso)', JSON.stringify(formMsg.text));
  check(await page.isVisible('#form-fallback') && (await page.getAttribute('#form-fallback-link', 'href')) === opened[0], 'link reserva aparece caso o WhatsApp não abra');
  check(await page.evaluate(() => !document.querySelector('#lead-form b, body img[src="x"]')), 'texto digitado nunca vira HTML');
  check(await page.evaluate(() => !document.cookie && localStorage.length === 0 && sessionStorage.length === 0), 'nenhum cookie ou dado guardado no navegador');

  console.log('\n▸ Etiqueta da loja');
  await page.locator('#tag-flip').scrollIntoViewIfNeeded();
  await page.click('#tag-flip');
  check(await page.getAttribute('#tag-flip', 'aria-pressed') === 'true' && await page.evaluate(() => document.getElementById('tag3d').classList.contains('is-flipped')), 'botão vira a etiqueta');
  await page.click('#tag3d');
  check(await page.getAttribute('#tag-flip', 'aria-pressed') === 'false', 'tocar na etiqueta desvira');

  console.log('\n▸ Barra fixa x formulário');
  await page.locator('#lead-form button[type="submit"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  check(!(await page.evaluate(() => document.getElementById('dock').classList.contains('is-on'))), 'barra fixa some sobre o formulário (não cobre o botão)');

  check(problems.length === expectedBlocks, 'console limpo durante toda a interação', problems.slice(expectedBlocks).join(' | '));
  await ctx.close();
}

async function noJsCheck(browser) {
  console.log('\n▸ Sem JavaScript');
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto(BASE);
  const vis = await page.evaluate(() => getComputedStyle(document.querySelector('.hero__title')).opacity);
  check(vis === '1', 'conteúdo visível mesmo sem JS');
  const wa = await page.$$eval('a[href^="https://wa.me/"]', (as) => as.length);
  check(wa > 5, 'links de WhatsApp funcionam sem JS');
  await ctx.close();
}

(async () => {
  const server = createServer().listen(PORT, '127.0.0.1');
  const browser = await chromium.launch();
  try {
    for (const [name, opts] of VIEWPORTS) await layoutChecks(browser, name, opts);
    await behaviourChecks(browser);
    await noJsCheck(browser);
  } catch (err) {
    failures += 1;
    console.error('\n✗ Erro inesperado:', err);
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`\n${passes} verificações ok, ${failures} falha(s).`);
  process.exit(failures ? 1 : 0);
})();
