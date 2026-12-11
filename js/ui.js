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
const TONES = [
  ['#7a2e0e', '#c7782f'], // amber
  ['#3a1d1d', '#8a3b3b'], // oud
  ['#1f1f24', '#5a5a66'], // smoke
  ['#b2475f', '#f0b6c2'], // rose
  ['#9b7a2f', '#e6cf8b'], // gold
  ['#4a6a5a', '#a9c9b6'], // green
];

function hash(s) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Elegant illustrated placeholder for products without photos. */
export function placeholderSVG(product) {
  const [dark, light] = TONES[hash(product.name) % TONES.length];
  const id = `g${hash(product.id || product.name)}`;
  const cat = `${product.category || ''} ${product.name || ''}`.toLowerCase();
  let shape;
  if (/skin|body|cream|butter|serum|lotion|oil|soap|care/.test(cat)) {
    if (/serum|oil/.test(cat)) {
      shape = `<rect x="84" y="62" width="32" height="26" rx="4" fill="#222"/><rect x="92" y="40" width="16" height="24" rx="6" fill="#111"/>
        <rect x="70" y="86" width="60" height="96" rx="12" fill="url(#${id})"/><rect x="78" y="118" width="44" height="34" rx="3" fill="#fff" opacity=".85"/>`;
    } else {
      shape = `<rect x="56" y="92" width="88" height="22" rx="6" fill="#f3efe9" stroke="#ddd"/>
        <rect x="52" y="112" width="96" height="66" rx="14" fill="url(#${id})"/><rect x="72" y="132" width="56" height="24" rx="3" fill="#fff" opacity=".85"/>`;
    }
  } else if (/gift|set/.test(cat)) {
    shape = `<rect x="44" y="96" width="112" height="84" rx="6" fill="url(#${id})"/><rect x="94" y="96" width="12" height="84" fill="#fff" opacity=".8"/>
      <rect x="40" y="84" width="120" height="18" rx="4" fill="${dark}"/><rect x="94" y="84" width="12" height="18" fill="#fff" opacity=".8"/>
      <path d="M100 84c-10-18-30-16-26-4 3 7 18 5 26 4zm0 0c10-18 30-16 26-4-3 7-18 5-26 4z" fill="#fff" opacity=".9"/>`;
  } else if (/incense|bakhoor|bukhoor/.test(cat)) {
    shape = `<path d="M60 120h80l-8 56H68z" fill="url(#${id})"/><rect x="56" y="112" width="88" height="12" rx="4" fill="${dark}"/>
      <path d="M100 108c-8-14 8-18 0-32m10 32c-8-14 8-18 0-32" stroke="#999" stroke-width="2" fill="none" opacity=".6"/>`;
  } else {
    shape = `<rect x="88" y="34" width="24" height="26" rx="3" fill="#c9a24a"/><rect x="92" y="58" width="16" height="12" fill="#b38d36"/>
      <rect x="62" y="68" width="76" height="112" rx="14" fill="url(#${id})"/>
      <rect x="62" y="68" width="76" height="112" rx="14" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>
      <rect x="74" y="80" width="10" height="84" rx="5" fill="#fff" opacity=".22"/>
      <rect x="80" y="116" width="40" height="22" rx="2" fill="#fff" opacity=".85"/>`;
  }
  return `<svg class="ph" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(product.name)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <rect width="200" height="200" fill="#f7f3ee"/><ellipse cx="100" cy="184" rx="58" ry="6" fill="#000" opacity=".07"/>${shape}</svg>`;
}

export function productImage(product, index = 0, attrs = '') {
  const src = product.images?.[index];
  if (src) return `<img src="${esc(src)}" alt="${esc(product.name)}" loading="lazy" decoding="async" ${attrs}>`;
  return placeholderSVG(product);
}

export const LOGO = `<img class="logo-img" src="assets/logo.png" alt="" width="40" height="40">`;
