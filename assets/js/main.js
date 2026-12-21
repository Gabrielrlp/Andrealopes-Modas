/**
 * Andréa Lopes · Moda Feminina — comportamento da página.
 *
 * Segurança:
 *  - Nenhum HTML é montado a partir de texto (sem innerHTML): todo conteúdo
 *    dinâmico entra via textContent / createElement. A CSP exige Trusted Types,
 *    então qualquer tentativa de injetar HTML por string é bloqueada pelo navegador.
 *  - Tudo que a cliente digita é limpo (caracteres de controle, marcas de
 *    formatação do WhatsApp, limite de tamanho) e só sai da página dentro do
 *    link wa.me, codificado com encodeURIComponent.
 *  - Nada é guardado (sem cookies, sem localStorage, sem requisições).
 */
import { STORE, PRODUCTS, CATEGORIES, SIZES } from './data.js';

const WA_BASE = `https://wa.me/${STORE.whatsapp}`;
const SITE_TAG = 'Vim pelo site da Andréa Lopes';

const MESSAGES = Object.freeze({
  geral: `Olá! ${SITE_TAG} e queria atendimento.`,
  condicional: `Olá! ${SITE_TAG}. Quero levar algumas peças no condicional para provar em casa. Como funciona?`,
  loja: `Olá! ${SITE_TAG}. Quero visitar a loja: pode me mandar a localização e o horário de atendimento?`,
  sugestoes: `Olá! ${SITE_TAG}. Estou procurando uma peça específica e queria sugestões.`,
});

const MODES = Object.freeze([
  { value: 'Levar no condicional', label: 'No condicional' },
  { value: 'Provar na loja', label: 'Na loja' },
]);

/* ------------------------------------------------------------------ utils */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Limpa texto livre antes de colocá-lo na mensagem. */
export function clean(value, max = 120, { multiline = false } = {}) {
  let text = String(value ?? '').normalize('NFC');
  // caracteres de controle, invisíveis e de direção (bidi) — evitam mensagens "disfarçadas"
  text = text.replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '');
  // marcas de formatação do WhatsApp
  text = text.replace(/[*_~`]/g, '');
  text = multiline ? text.replace(/\n{3,}/g, '\n\n') : text.replace(/\s*\n\s*/g, ' ');
  text = text.replace(/[ \t]{2,}/g, ' ').trim();
  return Array.from(text).slice(0, max).join('').trim();
}

export function waUrl(message) {
  return `${WA_BASE}?text=${encodeURIComponent(message)}`;
}

function openWhatsApp(url) {
  // noopener/noreferrer: a aba do WhatsApp não tem acesso a esta página.
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Cria elementos sem HTML em string. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function icon(id, cls = 'ico') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

function picture(base, { alt = '', width, height, small, sizes, lazy = true, smallWidth = 480 } = {}) {
  const dir = 'assets/img/';
  const webp = small ? `${dir}${small}.webp ${smallWidth}w, ${dir}${base}.webp ${width}w` : `${dir}${base}.webp`;
  const jpg = small ? `${dir}${small}.jpg ${smallWidth}w, ${dir}${base}.jpg ${width}w` : null;
  return el('picture', {},
    el('source', { type: 'image/webp', srcset: webp, sizes: small ? sizes : null }),
    el('img', {
      src: `${dir}${base}.jpg`,
      srcset: jpg,
      sizes: small ? sizes : null,
      width: String(width),
      height: String(height),
      alt,
      loading: lazy ? 'lazy' : null,
      decoding: 'async',
    }),
  );
}

const productById = (id) => PRODUCTS.find((p) => p.id === id);

/* ------------------------------------------------------------ links wa.me */

function hydrateWhatsAppLinks(root = document) {
  for (const link of $$('a[data-wa]', root)) {
    const msg = MESSAGES[link.dataset.wa] ?? MESSAGES.geral;
    link.href = waUrl(msg);
  }
}

/* ----------------------------------------------------------------- vitrine */

function renderShelf() {
  const shelf = $('#shelf');
  const filters = $('#filters');
  if (!shelf || !filters) return;

  const cards = PRODUCTS.map((p) => el('li', { class: 'card', dataset: { cat: p.category } },
    el('div', { class: 'card__media' },
      el('span', { class: 'card__cat', text: p.category }),
      picture(p.image, {
        alt: p.alt, width: p.width, height: p.height,
        small: p.imageSmall, sizes: '(min-width: 960px) 30vw, 78vw',
      }),
    ),
    el('div', { class: 'card__body' },
      el('h3', { class: 'card__name', text: p.name }),
      el('p', { class: 'card__sub', text: p.subtitle }),
      el('div', { class: 'card__foot' },
        swatchRow(p.colors),
        el('button', {
          class: 'card__btn', type: 'button',
          dataset: { openProduct: p.id },
          'aria-label': `Quero provar: ${p.name}`,
        }, el('span', { text: 'Quero provar' }), icon('i-arrow')),
      ),
    ),
  ));

  const ask = el('li', { class: 'card card--ask', dataset: { cat: '*' } },
    el('div', { class: 'card__media' },
      icon('i-hanger', 'big'),
      el('h3', { class: 'card__name', text: 'Procurando algo específico?' }),
      el('p', { text: 'Calça, short, um vestido para aquele evento… conta pra gente que a loja separa e te mostra.' }),
      el('a', {
        class: 'card__btn', href: waUrl(MESSAGES.sugestoes), target: '_blank', rel: 'noopener noreferrer',
      }, el('span', { text: 'Pedir sugestões' }), icon('i-arrow')),
    ),
  );

  shelf.replaceChildren(...cards, ask);

  // filtros a partir das categorias que existem na vitrine
  const cats = [...new Set(PRODUCTS.map((p) => p.category))];
  const options = [{ key: '*', label: 'Tudo', count: PRODUCTS.length }]
    .concat(cats.map((c) => ({ key: c, label: c, count: PRODUCTS.filter((p) => p.category === c).length })));

  const buttons = options.map((opt, i) => el('button', {
    class: 'filter', type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false', dataset: { filter: opt.key },
  }, opt.label, el('span', { class: 'filter__count', text: String(opt.count) })));

  filters.replaceChildren(...buttons);
  filters.addEventListener('click', (event) => {
    const btn = event.target.closest('.filter');
    if (!btn) return;
    const key = btn.dataset.filter;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    for (const card of $$('.card', shelf)) {
      const cat = card.dataset.cat;
      card.hidden = !(key === '*' || cat === key || cat === '*');
    }
    shelf.scrollTo({ left: 0, behavior: 'smooth' });
  });
}

function swatchRow(colors) {
  const row = el('span', { class: 'swatches', role: 'img', 'aria-label': `Cores: ${colors.map((c) => c.name).join(', ')}` });
  for (const c of colors) {
    const dot = el('span', { class: 'swatch', title: c.name });
    dot.style.backgroundColor = c.hex; // CSSOM (permitido pela CSP), não atributo style
    row.append(dot);
  }
  return row;
}

/* ------------------------------------------------- índice de categorias */

function renderIndex() {
  const list = $('#index-list');
  if (!list) return;
  list.replaceChildren(...CATEGORIES.map((cat, i) => el('li', { class: 'index__item reveal' },
    el('a', {
      href: waUrl(`Olá! ${SITE_TAG}. Quero ver as opções de ${cat.toLowerCase()} disponíveis.`),
      target: '_blank', rel: 'noopener noreferrer',
      'aria-label': `Ver opções de ${cat.toLowerCase()} no WhatsApp`,
    },
    el('span', { class: 'index__n', text: String(i + 1).padStart(2, '0') }),
    el('span', { class: 'index__name', text: cat }),
    el('span', { class: 'index__go' }, el('span', { text: 'Ver opções' }), icon('i-arrow'))),
  )));
}

/* ------------------------------------------------------ ficha da peça */

let lastTrigger = null;

function buildProductMessage(product, { color, size, mode }) {
  const lines = [
    `Olá! ${SITE_TAG} e me interessei por:`,
    `• ${product.name} (${product.subtitle})`,
  ];
  if (color) lines.push(`• Cor: ${color}`);
  if (size) lines.push(`• Tamanho: ${size}`);
  lines.push('');
  lines.push(mode === 'Provar na loja'
    ? 'Quero provar na loja. Tem disponível?'
    : 'Quero levar no condicional. Tem disponível?');
  return lines.join('\n');
}

function openProduct(id, trigger) {
  const product = productById(id);
  const sheet = $('#sheet');
  const body = $('#sheet-body');
  if (!product || !sheet || !body) return;
  lastTrigger = trigger ?? null;

  const state = { color: product.colors[0]?.name ?? '', size: '', mode: MODES[0].value };

  const colorOut = el('output', { text: state.color });
  const colors = el('div', { class: 'colors' }, product.colors.map((c, i) => {
    const face = c.thumb
      ? el('span', { class: 'color__face' }, el('img', { src: `assets/img/${c.thumb}.jpg`, alt: '', width: '68', height: '88', loading: 'lazy' }))
      : el('span', { class: 'color__face color__face--dot' });
    if (!c.thumb) face.style.backgroundColor = c.hex;
    return el('label', { class: 'color', title: c.name },
      el('input', { type: 'radio', name: 'cor', value: c.name, checked: i === 0, 'aria-label': c.name }),
      face);
  }));

  const sizes = el('div', { class: 'chips' }, SIZES.map((s) => el('label', { class: 'chip' },
    el('input', { type: 'radio', name: 'tamanho', value: s }),
    el('span', { text: s }))));

  const modes = el('div', { class: 'chips chips--wide' }, MODES.map((m, i) => el('label', { class: 'chip' },
    el('input', { type: 'radio', name: 'modo', value: m.value, checked: i === 0 }),
    el('span', { text: m.label }))));

  const error = el('p', { class: 'sheet__error', role: 'alert' });
  const cta = el('a', {
    class: 'btn btn--ink btn--lg btn--block', href: waUrl(buildProductMessage(product, state)),
    target: '_blank', rel: 'noopener noreferrer', id: 'sheet-cta',
  }, icon('i-wa'), el('span', { text: 'Pedir pelo WhatsApp' }));

  const form = el('form', { class: 'sheet__content', novalidate: true, 'aria-describedby': 'sheet-legal' },
    el('header', {},
      el('p', { class: 'sheet__cat', text: product.category }),
      el('h2', { class: 'sheet__title', id: 'sheet-title', text: product.name }),
      el('p', { class: 'sheet__sub', text: product.subtitle })),
    product.note ? el('p', { class: 'sheet__note', text: product.note }) : null,
    product.features?.length ? el('ul', { class: 'sheet__feats' }, product.features.map((f) => el('li', { text: f }))) : null,
    el('fieldset', {}, el('legend', {}, 'Cor', colorOut), colors),
    el('fieldset', {}, el('legend', { text: 'Tamanho' }), sizes),
    el('fieldset', {}, el('legend', { text: 'Como prefere provar?' }), modes),
    error,
    cta,
    el('p', { class: 'sheet__legal', id: 'sheet-legal', text: 'Você confirma disponibilidade e condições direto com a loja. Nada é cobrado pelo site.' }),
  );

  const refresh = () => { cta.href = waUrl(buildProductMessage(product, state)); };

  form.addEventListener('change', (event) => {
    const { name, value } = event.target;
    if (name === 'cor') { state.color = value; colorOut.textContent = value; }
    if (name === 'tamanho') { state.size = value; error.textContent = ''; }
    if (name === 'modo') state.mode = value;
    refresh();
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  cta.addEventListener('click', (event) => {
    if (!state.size) {
      event.preventDefault();
      error.textContent = 'Escolha um tamanho (ou “Não sei”) para a loja separar a peça certa.';
      sizes.querySelector('input')?.focus();
    }
  });

  body.replaceChildren(
    el('div', { class: 'sheet__media' }, picture(product.image, {
      alt: product.alt, width: product.width, height: product.height, lazy: false,
      small: product.imageSmall, sizes: '(min-width: 640px) 40vw, 100vw',
    })),
    form,
  );

  document.documentElement.classList.add('is-locked');
  sheet.showModal();
  sheet.scrollTop = 0;
  $('#sheet-close')?.focus();
}

function setupSheet() {
  const sheet = $('#sheet');
  if (!sheet) return;

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open-product]');
    if (!trigger) return;
    event.preventDefault();
    openProduct(trigger.dataset.openProduct, trigger);
  });

  $('#sheet-close')?.addEventListener('click', () => sheet.close());
  // clique fora do conteúdo (no backdrop) fecha
  sheet.addEventListener('click', (event) => { if (event.target === sheet) sheet.close(); });
  sheet.addEventListener('close', () => {
    document.documentElement.classList.remove('is-locked');
    $('#sheet-body')?.replaceChildren();
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus({ preventScroll: true });
  });
}

/* ------------------------------------------------- formulário de lead */

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}' .-]{0,39}$/u;

export function buildLeadMessage({ nome, tamanho, pecas, ocasiao, modo, recado }) {
  const lines = [`Olá! Meu nome é ${nome}. ${SITE_TAG} e queria uma seleção de peças:`];
  lines.push(`• Tamanho: ${tamanho}`);
  if (pecas.length) lines.push(`• Procuro: ${pecas.join(', ')}`);
  if (ocasiao) lines.push(`• Ocasião: ${ocasiao}`);
  lines.push(`• Prefiro: ${modo === 'Provar na loja' ? 'provar na loja' : 'levar no condicional'}`);
  if (recado) lines.push('', `Recado: ${recado}`);
  return lines.join('\n');
}

function setupLeadForm() {
  const form = $('#lead-form');
  if (!form) return;

  const sizeBox = $('#f-tamanho');
  const piecesBox = $('#f-pecas');
  sizeBox.replaceChildren(...SIZES.map((s) => el('label', { class: 'chip' },
    el('input', { type: 'radio', name: 'tamanho', value: s, required: true }), el('span', { text: s }))));
  piecesBox.replaceChildren(...CATEGORIES.map((c) => el('label', { class: 'chip' },
    el('input', { type: 'checkbox', name: 'pecas', value: c }), el('span', { text: c }))));

  const nameInput = $('#f-nome');
  const nameErr = $('#e-nome');
  const sizeErr = $('#e-tamanho');
  const recado = $('#f-recado');
  const counter = $('#c-recado');
  const fallback = $('#form-fallback');
  const fallbackLink = $('#form-fallback-link');

  const allowedSizes = new Set(SIZES);
  const allowedPieces = new Set(CATEGORIES);
  const allowedOccasions = new Set($$('#f-ocasiao option').map((o) => o.value));
  const allowedModes = new Set(MODES.map((m) => m.value));

  recado.addEventListener('input', () => { counter.textContent = `${Array.from(recado.value).length}/280`; });
  nameInput.addEventListener('input', () => { nameInput.removeAttribute('aria-invalid'); nameErr.textContent = ''; });
  sizeBox.addEventListener('change', () => { sizeBox.classList.remove('is-invalid'); sizeErr.textContent = ''; });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);

    const nome = clean(data.get('nome'), 40);
    const tamanho = String(data.get('tamanho') ?? '');
    // só aceita valores que existem na página (ignora qualquer valor forjado)
    const pecas = data.getAll('pecas').map(String).filter((p) => allowedPieces.has(p));
    const ocasiaoRaw = String(data.get('ocasiao') ?? '');
    const ocasiao = allowedOccasions.has(ocasiaoRaw) ? ocasiaoRaw : '';
    const modoRaw = String(data.get('modo') ?? '');
    const modo = allowedModes.has(modoRaw) ? modoRaw : MODES[0].value;
    const recadoTxt = clean(data.get('recado'), 280, { multiline: true });

    let firstInvalid = null;
    if (!nome || !NAME_RE.test(nome)) {
      nameInput.setAttribute('aria-invalid', 'true');
      nameErr.textContent = nome ? 'Use só letras no nome, por favor.' : 'Escreva seu nome para a loja te chamar.';
      firstInvalid ??= nameInput;
    }
    if (!allowedSizes.has(tamanho)) {
      sizeBox.classList.add('is-invalid');
      sizeErr.textContent = 'Escolha um tamanho (ou “Não sei”).';
      firstInvalid ??= sizeBox.querySelector('input');
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const url = waUrl(buildLeadMessage({ nome, tamanho, pecas, ocasiao, modo, recado: recadoTxt }));
    fallbackLink.href = url;
    fallback.hidden = false;
    openWhatsApp(url);
  });
}

/* ----------------------------------------------------- loja / etiqueta */

function setupStore() {
  if (STORE.address) $('#store-address').textContent = STORE.address;
  if (STORE.hours) $('#store-hours').textContent = STORE.hours;

  const tag = $('#tag3d');
  const btn = $('#tag-flip');
  if (!tag || !btn) return;
  const flip = () => {
    const on = tag.classList.toggle('is-flipped');
    btn.setAttribute('aria-pressed', String(on));
  };
  btn.addEventListener('click', flip);
  tag.addEventListener('click', flip);
}

/* -------------------------------------------------- scroll e animações */

function setupScrollUi() {
  const topbar = $('#topo');
  const dock = $('#dock');
  const heroActions = $('#hero-actions');
  const leadForm = $('#lead-form');

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      topbar?.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (!('IntersectionObserver' in window)) {
    $$('.reveal').forEach((n) => n.classList.add('is-in'));
    return;
  }

  // dock: aparece depois que os botões do topo saem da tela, some no formulário
  let pastHero = false;
  let inForm = false;
  const setDock = () => {
    const on = pastHero && !inForm;
    dock.classList.toggle('is-on', on);
    dock.setAttribute('aria-hidden', String(!on));
    $$('a', dock).forEach((a) => (on ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1')));
  };
  if (dock && heroActions) {
    new IntersectionObserver(([entry]) => {
      pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      setDock();
    }).observe(heroActions);
  }
  if (dock && leadForm) {
    new IntersectionObserver(([entry]) => { inForm = entry.isIntersecting; setDock(); }, { threshold: 0.15 }).observe(leadForm);
  }

  const revealer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      revealer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

  for (const group of $$('.promises, .steps, .index__list')) {
    $$('.reveal', group).forEach((n, i) => { n.style.transitionDelay = `${Math.min(i, 6) * 70}ms`; });
  }
  $$('.reveal').forEach((n) => revealer.observe(n));
}

/* ------------------------------------------------------------------ init */

function init() {
  renderShelf();
  renderIndex();
  hydrateWhatsAppLinks();
  setupSheet();
  setupLeadForm();
  setupStore();
  setupScrollUi();
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
}

init();
