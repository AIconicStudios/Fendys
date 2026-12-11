import { CONFIG } from './config.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

export function money(n) {
  const v = Number(n || 0);
  return `${CONFIG.STORE.currencySymbol} ${v.toLocaleString('en-GH', {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function waLink(text) {
  return `https://wa.me/${CONFIG.STORE.whatsapp}?text=${encodeURIComponent(text)}`;
}

let toastTimer;
export function toast(message, type = '') {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.className = `toast show ${type}`;
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

export function fmtDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// ------------------------------------------------------------------ icons
const svg = (d, extra = '') =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const icon = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
  shop: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
  heartFill: svg('<path fill="currentColor" d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
  bag: svg('<path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  truck: svg('<path d="M1 4h14v12H1z"/><path d="M15 9h4l4 4v3h-8z"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="18.5" r="2"/>'),
  pin: svg('<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
  shield: svg('<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z"/><path d="m9 12 2 2 4-4"/>'),
  sparkle: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  back: svg('<path d="M15 18 9 12l6-6"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 15h10l1-15"/>'),
  receipt: svg('<path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  whatsapp: `<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.2.6 4.4 1.7 6.3L3.2 29l7.3-1.9a12.8 12.8 0 0 0 5.5 1.3c7 0 12.7-5.7 12.7-12.7S23 3 16 3zm0 23.2c-1.8 0-3.6-.5-5.2-1.4l-.4-.2-4.3 1.1 1.2-4.2-.3-.4a10.5 10.5 0 1 1 9 5.1zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.5-1.6-.9-.8-1.6-1.9-1.7-2.2-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5.1 2.9 1.1 3.4.9 4.1.9.6-.1 1.9-.8 2.2-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.6-.4z"/></svg>`,
  instagram: svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>'),
  tiktok: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.3 7.3 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6z"/></svg>`,
  lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
};

// ------------------------------------------------- product image fallback
// Refined "packshot" illustrations used until real photos are uploaded.
const TONES = [
  ['#a88452', '#f1e3c6'], // champagne
  ['#9c6b74', '#f0d9d8'], // rose
  ['#2f2c2c', '#8f8984'], // smoke
  ['#8a4f22', '#e3b37e'], // amber
  ['#4b2328', '#a16469'], // oud
  ['#56705f', '#cfdccf'], // jade
];

function hash(s) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

export function placeholderSVG(product) {
  const [dark, light] = TONES[hash(`${product.name}${product.category}`) % TONES.length];
  const k = `g${hash((product.id || '') + product.name)}`;
  const cat = `${product.category || ''} ${product.name || ''}`.toLowerCase();
  const label = (x, y, w, h, size = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fffdf8" opacity=".94"/>
    <rect x="${x + 2.5}" y="${y + 2.5}" width="${w - 5}" height="${h - 5}" fill="none" stroke="#b8975a" stroke-width=".5"/>
    <text x="${x + w / 2}" y="${y + h / 2 + size * 0.36}" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-style="italic" font-size="${size}" fill="#7d6236">FL</text>`;
  let shape;
  if (/serum|oil|drop/.test(cat)) {
    shape = `<rect x="91" y="58" width="18" height="30" rx="9" fill="#1d1a1a"/><rect x="86" y="84" width="28" height="18" rx="2" fill="url(#m${k})"/>
      <rect x="70" y="100" width="60" height="100" rx="8" fill="url(#b${k})"/><rect x="76" y="108" width="4" height="84" rx="2" fill="#fff" opacity=".28"/>
      ${label(80, 132, 40, 30, 11)}`;
  } else if (/skin|body|cream|butter|lotion|soap|care/.test(cat)) {
    shape = `<rect x="58" y="120" width="84" height="20" rx="3" fill="url(#m${k})"/>
      <rect x="54" y="138" width="92" height="62" rx="10" fill="url(#b${k})"/><rect x="60" y="144" width="4" height="48" rx="2" fill="#fff" opacity=".28"/>
      ${label(78, 152, 44, 32, 12)}`;
  } else if (/gift|set/.test(cat)) {
    shape = `<rect x="46" y="110" width="108" height="90" rx="2" fill="url(#b${k})"/>
      <rect x="42" y="100" width="116" height="18" rx="1.5" fill="${dark}"/>
      <rect x="96" y="100" width="8" height="100" fill="url(#m${k})"/>
      <path d="M100 100c-8-16-28-18-26-6 2 7 17 6 26 6zm0 0c8-16 28-18 26-6-2 7-17 6-26 6z" fill="none" stroke="url(#m${k})" stroke-width="3"/>
      ${label(74, 146, 52, 26, 11)}`;
  } else if (/incense|bakhoor|bukhoor/.test(cat)) {
    shape = `<path d="M62 140h76l-10 60H72z" fill="url(#b${k})"/><rect x="58" y="132" width="84" height="10" rx="1.5" fill="url(#m${k})"/>
      <path d="M96 126c-6-12 6-16 0-30m10 30c-6-12 6-16 0-30" stroke="${dark}" stroke-width="1" fill="none" opacity=".35"/>
      ${label(84, 158, 32, 22, 10)}`;
  } else {
    shape = `<rect x="84" y="50" width="32" height="32" rx="2" fill="url(#m${k})"/><rect x="91" y="80" width="18" height="10" fill="#cdb27a"/>
      <rect x="58" y="88" width="84" height="112" rx="9" fill="url(#b${k})"/>
      <rect x="61" y="91" width="78" height="106" rx="7" fill="none" stroke="#fff" stroke-opacity=".3"/>
      <rect x="66" y="98" width="5" height="92" rx="2.5" fill="#fff" opacity=".3"/>
      ${label(78, 128, 44, 34, 13)}`;
  }
  return `<svg class="ph" viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(product.name)}">
    <defs>
      <radialGradient id="bg${k}" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fffdf9"/><stop offset="1" stop-color="#ede4d9"/></radialGradient>
      <linearGradient id="b${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${dark}" stop-opacity=".92"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="m${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c7c45"/><stop offset=".35" stop-color="#ecd9a8"/><stop offset=".6" stop-color="#b08f55"/><stop offset="1" stop-color="#e6d2a0"/></linearGradient>
    </defs>
    <rect width="200" height="250" fill="url(#bg${k})"/>
    <ellipse cx="100" cy="203" rx="54" ry="4" fill="#3a2a20" opacity=".1"/>
    <g transform="translate(0,6)">${shape}</g></svg>`;
}

export function productImage(product, index = 0, attrs = '') {
  const src = product.images?.[index];
  if (src) return `<img src="${esc(src)}" alt="${esc(product.name)}" loading="lazy" decoding="async" ${attrs}>`;
  return placeholderSVG(product);
}

export const LOGO = `<img class="logo-img" src="assets/logo.png" alt="" width="40" height="40">`;
