import { CONFIG } from './config.js';
import {
  isDemo, cachedProducts, fetchProducts, fetchSettings,
  startCheckout, verifyPayment, trackOrder,
} from './api.js';
import { cart, wishlist, myOrders, checkoutDraft } from './store.js';
import { $, $$, esc, money, waLink, toast, fmtDate, icon, productImage } from './ui.js';
import { DEMO_SETTINGS } from './demo-data.js';

const S = CONFIG.STORE;
const CATEGORY_ORDER = ['Arabian Perfumes', 'Designer Perfumes', 'Niche Perfumes', 'Skin Care', 'Body Care', 'Gift Sets'];

const state = {
  products: cachedProducts() || [],
  loaded: !!cachedProducts(),
  settings: DEMO_SETTINGS,
  shop: { q: '', c: '', sort: 'new' },
};

const view = $('#view');
const byId = (id) => state.products.find((p) => p.id === id);

// ================================================================ helpers
function categories() {
  const counts = new Map();
  for (const p of state.products) counts.set(p.category, (counts.get(p.category) || 0) + 1);
  return [...counts.keys()].sort((a, b) => {
    const ia = CATEGORY_ORDER.indexOf(a), ib = CATEGORY_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  }).map((name) => ({ name, count: counts.get(name) }));
}

function discount(p) {
  const c = Number(p.compare_at_price);
  return c > Number(p.price) ? Math.round((1 - Number(p.price) / c) * 100) : 0;
}

function cartLines() {
  return cart.items()
    .map((i) => ({ ...i, product: byId(i.id) }))
    .filter((l) => l.product);
}

function cartSubtotal(lines = cartLines()) {
  return lines.reduce((s, l) => s + Number(l.product.price) * l.qty, 0);
}

function paragraphs(text) {
  return String(text || '').split(/\n{2,}/).map((para) =>
    `<p>${esc(para).replace(/\n/g, '<br>')}</p>`).join('');
}

function setTitle(t) {
  document.title = t ? `${t} · ${S.name}` : `${S.name} — ${S.tagline}`;
}

const loadingGrid = (n = 4) =>
  `<div class="grid">${'<div class="card skeleton"><div class="card-img"></div><div class="card-body"><i></i><i></i><i></i></div></div>'.repeat(n)}</div>`;

// ============================================================ components
function productCard(p) {
  const off = discount(p);
  const sold = p.stock <= 0;
  const fav = wishlist.has(p.id);
  return `<article class="card${sold ? ' is-sold' : ''}">
    <div class="card-media">
      <a class="card-img" href="#/p/${esc(p.id)}" aria-label="${esc(p.name)}">
        ${productImage(p)}
        ${sold ? '<span class="badge badge-dark">Sold out</span>'
          : off ? `<span class="badge">Sale</span>`
          : p.stock <= 3 ? '<span class="badge badge-light">Few left</span>' : ''}
      </a>
      <button class="wish${fav ? ' on' : ''}" data-wish="${esc(p.id)}" aria-label="${fav ? 'Remove from' : 'Add to'} wishlist" aria-pressed="${fav}">${fav ? icon.heartFill : icon.heart}</button>
      ${sold ? '' : `<button class="quick-add" data-add="${esc(p.id)}" aria-label="Add ${esc(p.name)} to bag">${icon.bag}</button>`}
    </div>
    <div class="card-body">
      <span class="eyebrow">${esc(p.brand || p.category)}</span>
      <a class="card-name" href="#/p/${esc(p.id)}">${esc(p.name)}</a>
      <div class="price-row"><span class="price">${money(p.price)}</span>${off ? `<s>${money(p.compare_at_price)}</s>` : ''}</div>
    </div>
  </article>`;
}

function grid(list, empty = 'No products here yet.') {
  if (!state.loaded) return loadingGrid(8);
  if (!list.length) return `<div class="empty"><p>${empty}</p></div>`;
  return `<div class="grid">${list.map(productCard).join('')}</div>`;
}

function qtyStepper(id, qty, max, attr = 'data-line') {
  return `<div class="stepper" ${attr}="${esc(id)}">
    <button type="button" data-step="-1" aria-label="Decrease">${icon.minus}</button>
    <input type="number" inputmode="numeric" min="1" max="${max}" value="${qty}" aria-label="Quantity">
    <button type="button" data-step="1" aria-label="Increase" ${qty >= max ? 'disabled' : ''}>${icon.plus}</button>
  </div>`;
}

// ================================================================= views
function homeView() {
  setTitle('');
  const featured = state.products.filter((p) => p.featured && p.stock > 0).slice(0, 8);
  const fresh = state.products.slice(0, 4);
  const cats = categories();
  const head = (eyebrow, title) => `<div class="section-head center"><span class="eyebrow">${eyebrow}</span><h2>${title}</h2></div>`;
  return `
  <section class="hero">
    <div class="hero-inner">
      <img class="hero-logo" src="assets/logo.png" alt="" width="92" height="92">
      <span class="eyebrow light">Maison de parfum · Accra</span>
      <h1>Fendy's <em>Lux</em></h1>
      <span class="rule"></span>
      <p class="hero-sub">Arabian, designer &amp; niche perfumes<br>and luxury skin care</p>
      <div class="hero-actions">
        <a class="btn btn-light" href="#/shop">Discover the collection</a>
        <a class="hero-link" href="${waLink(`Hi ${S.name}, I'd like to make an enquiry.`)}" target="_blank" rel="noopener">${icon.whatsapp} Speak with us</a>
      </div>
    </div>
  </section>

  ${cats.length ? `<section class="section">
    ${head('Explore', 'Shop by category')}
    <div class="cat-row">
      ${cats.map((c) => {
        const sample = state.products.find((p) => p.category === c.name && p.images?.length) || state.products.find((p) => p.category === c.name);
        return `<a class="cat-tile" href="#/shop?c=${encodeURIComponent(c.name)}">
          <span class="cat-img">${sample ? productImage(sample) : ''}</span>
          <span class="cat-name">${esc(c.name)}</span></a>`;
      }).join('')}
    </div></section>` : ''}

  ${featured.length ? `<section class="section">
    ${head('Curated for you', 'The Signature Edit')}
    <div class="scroller">${featured.map(productCard).join('')}</div>
    <div class="section-foot"><a href="#/shop" class="link">View the collection</a></div>
  </section>` : ''}

  <section class="trust">
    <div>${icon.truck}<b>Nationwide delivery</b><span>Anywhere in Ghana</span></div>
    <div>${icon.pin}<b>Pickup</b><span>${esc(S.location)}</span></div>
    <div>${icon.lock}<b>Secure payment</b><span>Mobile Money &amp; card</span></div>
    <div>${icon.sparkle}<b>Authentic</b><span>Guaranteed genuine</span></div>
  </section>

  <section class="section">
    ${head('Just arrived', 'New in')}
    ${grid(fresh)}
    <div class="section-foot"><a href="#/shop" class="link">Shop all</a></div>
  </section>

  <section class="cta">
    <span class="eyebrow light">Personal consultation</span>
    <h2>Find your signature scent</h2>
    <p>Tell us the notes you love and we will guide you to the perfect perfume or skin ritual.</p>
    <a class="btn btn-ghost-light" href="${waLink(`Hi ${S.name}, can you help me choose a scent?`)}" target="_blank" rel="noopener">${icon.whatsapp} Chat on WhatsApp</a>
  </section>`;
}

function shopResults() {
  const { q, c, sort } = state.shop;
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  let list = state.products.filter((p) => {
    if (c && p.category !== c) return false;
    if (!terms.length) return true;
    const hay = `${p.name} ${p.brand || ''} ${p.category} ${p.description || ''}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  const sorters = {
    new: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  list = [...list].sort(sorters[sort] || sorters.new);
  // sold-out items go last
  list.sort((a, b) => (a.stock <= 0) - (b.stock <= 0));
  return `<p class="muted small results-count">${state.loaded ? `${list.length} product${list.length === 1 ? '' : 's'}` : 'Loading…'}</p>
    ${grid(list, q ? `No results for “${esc(q)}”. Try another word.` : 'No products in this category yet.')}`;
}

function shopView(params) {
  state.shop.q = params.get('q') || '';
  state.shop.c = params.get('c') || '';
  state.shop.sort = params.get('sort') || 'new';
  setTitle(state.shop.c || 'Shop');
  const { q, c, sort } = state.shop;
  return `<section class="section">
    <h1 class="page-title">${esc(c || 'All products')}</h1>
    <div class="filters">
      <label class="search-box">${icon.search}<input id="shop-q" type="search" placeholder="Search perfumes, skin care…" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></label>
      <select id="shop-sort" aria-label="Sort">
        <option value="new" ${sort === 'new' ? 'selected' : ''}>Newest</option>
        <option value="low" ${sort === 'low' ? 'selected' : ''}>Price: low to high</option>
        <option value="high" ${sort === 'high' ? 'selected' : ''}>Price: high to low</option>
        <option value="name" ${sort === 'name' ? 'selected' : ''}>Name A–Z</option>
      </select>
    </div>
    <div class="chips" role="tablist">
      <button class="chip${!c ? ' on' : ''}" data-cat="">All</button>
      ${categories().map((x) => `<button class="chip${c === x.name ? ' on' : ''}" data-cat="${esc(x.name)}">${esc(x.name)}</button>`).join('')}
    </div>
    <div id="shop-results">${shopResults()}</div>
  </section>`;
}

function syncShopUrl() {
  const p = new URLSearchParams();
  if (state.shop.q) p.set('q', state.shop.q);
  if (state.shop.c) p.set('c', state.shop.c);
  if (state.shop.sort !== 'new') p.set('sort', state.shop.sort);
  const qs = p.toString();
  history.replaceState(null, '', `#/shop${qs ? `?${qs}` : ''}`);
}

function productView(id) {
  const p = byId(id);
  if (!p) {
    if (!state.loaded) return `<section class="section">${loadingGrid(2)}</section>`;
    return `<section class="section empty"><h1 class="page-title">Product not found</h1><p>It may have sold out or been removed.</p><a class="btn btn-primary" href="#/shop">Back to shop</a></section>`;
  }
  setTitle(p.name);
  const off = discount(p);
  const sold = p.stock <= 0;
  const max = Math.max(1, Math.min(p.stock, 20));
  const imgs = p.images?.length ? p.images : [null];
  const related = state.products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const link = `${location.origin}${location.pathname}#/p/${p.id}`;
  return `<section class="section product">
    <a class="back-link" href="#/shop">${icon.back} Shop</a>
    <div class="product-grid">
      <div class="gallery">
        <div class="gallery-track" id="gallery">
          ${imgs.map((_, i) => `<div class="gallery-slide">${productImage(p, i, i === 0 ? 'loading="eager" fetchpriority="high"' : '')}</div>`).join('')}
        </div>
        ${imgs.length > 1 ? `<div class="thumbs">${imgs.map((_, i) => `<button class="thumb${i ? '' : ' on'}" data-slide="${i}" aria-label="Image ${i + 1}">${productImage(p, i)}</button>`).join('')}</div>` : ''}
        ${off ? `<span class="badge badge-lg">Sale · ${off}% off</span>` : ''}
      </div>
      <div class="product-info">
        <span class="eyebrow">${esc([p.category, p.brand].filter(Boolean).join(' · '))}</span>
        <h1>${esc(p.name)}</h1>
        ${p.size ? `<p class="muted">${esc(p.size)}</p>` : ''}
        <div class="price-row lg"><span class="price">${money(p.price)}</span>${off ? `<s>${money(p.compare_at_price)}</s>` : ''}</div>
        <p class="stock ${sold ? 'out' : p.stock <= 3 ? 'low' : 'in'}">${sold ? 'Sold out' : p.stock <= 3 ? `Only ${p.stock} left` : 'In stock'}</p>
        ${sold ? '' : `<div class="buy-row">
          ${qtyStepper(p.id, 1, max, 'data-pqty')}
          <button class="btn btn-primary grow" data-add-qty="${esc(p.id)}">Add to bag</button>
        </div>
        <button class="btn btn-outline btn-block" data-buy="${esc(p.id)}">Buy it now</button>`}
        <div class="row-actions product-actions">
          <a class="text-action grow" href="${waLink(`Hi ${S.name}, I'm interested in ${p.name}${p.size ? ` (${p.size})` : ''} — ${link}`)}" target="_blank" rel="noopener">${icon.whatsapp} Ask about this item</a>
          <button class="icon-btn wish-lg${wishlist.has(p.id) ? ' on' : ''}" data-wish="${esc(p.id)}" aria-label="Wishlist">${wishlist.has(p.id) ? icon.heartFill : icon.heart}</button>
          <button class="icon-btn" data-share="${esc(p.id)}" aria-label="Share"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg></button>
        </div>
        ${p.description ? `<div class="desc"><h3>Description</h3>${paragraphs(p.description)}</div>` : ''}
        <ul class="perks">
          <li>${icon.truck} Nationwide delivery across Ghana</li>
          <li>${icon.pin} Free pickup at ${esc(S.location)}</li>
          <li>${icon.lock} Secure payment with Mobile Money or card</li>
        </ul>
      </div>
    </div>
  </section>
  ${related.length ? `<section class="section"><div class="section-head"><h2>You may also like</h2></div><div class="grid">${related.map(productCard).join('')}</div></section>` : ''}`;
}

function cartView() {
  setTitle('Your bag');
  const lines = cartLines();
  if (!state.loaded) return `<section class="section">${loadingGrid(2)}</section>`;
  if (!lines.length) {
    return `<section class="section empty">${icon.bag}<h1 class="page-title">Your bag is empty</h1>
      <p>Discover our perfumes and skin care.</p><a class="btn btn-primary" href="#/shop">Start shopping</a></section>`;
  }
  const sub = cartSubtotal(lines);
  return `<section class="section narrow">
    <h1 class="page-title">Your bag <span class="muted">(${cart.count()})</span></h1>
    <div class="lines">
      ${lines.map(({ product: p, qty }) => {
        const issue = p.stock <= 0 ? 'Sold out — please remove' : qty > p.stock ? `Only ${p.stock} available` : '';
        return `<div class="line">
          <a class="line-img" href="#/p/${esc(p.id)}">${productImage(p)}</a>
          <div class="line-info">
            <a href="#/p/${esc(p.id)}" class="line-name">${esc(p.name)}</a>
            <span class="muted small">${esc(p.size || p.category)}</span>
            ${issue ? `<span class="warn small">${issue}</span>` : ''}
            <div class="line-bottom">
              ${qtyStepper(p.id, qty, Math.max(1, Math.min(p.stock, 50)))}
              <b>${money(Number(p.price) * qty)}</b>
            </div>
          </div>
          <button class="icon-btn ghost" data-remove="${esc(p.id)}" aria-label="Remove">${icon.trash}</button>
        </div>`;
      }).join('')}
    </div>
    <div class="summary">
      <div class="sum-row"><span>Subtotal</span><b>${money(sub)}</b></div>
      <p class="muted small">Delivery or pickup is chosen at checkout.</p>
      <a class="btn btn-primary btn-block btn-lg" href="#/checkout">Checkout · ${money(sub)}</a>
      <a class="btn btn-link btn-block" href="#/shop">Continue shopping</a>
    </div>
  </section>`;
}

function checkoutView() {
  setTitle('Checkout');
  const lines = cartLines();
  if (state.loaded && !lines.length) { location.hash = '#/cart'; return ''; }
  const d = checkoutDraft.get();
  const fee = Number(state.settings.delivery_fee || 0);
  const ful = d.fulfilment === 'pickup' ? 'pickup' : 'delivery';
  return `<section class="section checkout">
    <a class="back-link" href="#/cart">${icon.back} Bag</a>
    <h1 class="page-title">Checkout</h1>
    ${isDemo ? '<div class="notice">Demo mode: payments are switched off until Supabase & Paystack are connected.</div>' : ''}
    <form id="checkout-form" class="checkout-grid" novalidate>
      <div class="form-col">
        <fieldset>
          <legend>Your details</legend>
          <label class="field"><span>Full name</span><input name="name" autocomplete="name" required value="${esc(d.name)}"></label>
          <label class="field"><span>Phone / WhatsApp</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="024 000 0000" required value="${esc(d.phone)}"></label>
          <label class="field"><span>Email <small class="muted">(for your receipt)</small></span><input name="email" type="email" autocomplete="email" required value="${esc(d.email)}"></label>
        </fieldset>
        <fieldset>
          <legend>How do you want to receive it?</legend>
          <div class="options">
            <label class="option"><input type="radio" name="fulfilment" value="delivery" ${ful === 'delivery' ? 'checked' : ''}>
              <span>${icon.truck}<b>Delivery</b><small>${fee > 0 ? money(fee) : 'Rider fee paid on delivery'}</small></span></label>
            <label class="option"><input type="radio" name="fulfilment" value="pickup" ${ful === 'pickup' ? 'checked' : ''}>
              <span>${icon.pin}<b>Pickup</b><small>Free · ${esc(S.location)}</small></span></label>
          </div>
          <p class="muted small" id="ful-note">${esc(ful === 'pickup' ? state.settings.pickup_note : state.settings.delivery_note)}</p>
          <div id="address-fields" ${ful === 'pickup' ? 'hidden' : ''}>
            <label class="field"><span>Delivery address / landmark</span><textarea name="address" rows="2" autocomplete="street-address">${esc(d.address)}</textarea></label>
            <label class="field"><span>Town / City</span><input name="city" autocomplete="address-level2" value="${esc(d.city)}"></label>
          </div>
          <label class="field"><span>Note <small class="muted">(optional)</small></span><input name="note" maxlength="300" placeholder="Gift message, preferred time…"></label>
        </fieldset>
      </div>
      <aside class="summary sticky">
        <h3>Order summary</h3>
        <div class="mini-lines">
          ${lines.map(({ product: p, qty }) => `<div class="mini-line"><span class="mini-img">${productImage(p)}<i>${qty}</i></span><span class="grow">${esc(p.name)}<br><small class="muted">${esc(p.size || '')}</small></span><b>${money(p.price * qty)}</b></div>`).join('')}
        </div>
        <div class="sum-row"><span>Subtotal</span><span>${money(cartSubtotal(lines))}</span></div>
        <div class="sum-row"><span>Delivery</span><span id="sum-fee"></span></div>
        <div class="sum-row total"><span>Total</span><b id="sum-total"></b></div>
        <button class="btn btn-primary btn-block btn-lg" id="pay-btn" type="submit">${icon.lock} <span>Pay now</span></button>
        <p class="secured">Secured by <b>Paystack</b> · Mobile Money · Card</p>
        <div id="retry-box"></div>
      </aside>
    </form>
  </section>`;
}

function updateCheckoutTotals() {
  const form = $('#checkout-form');
  if (!form) return;
  const ful = form.fulfilment.value;
  const fee = ful === 'delivery' ? Number(state.settings.delivery_fee || 0) : 0;
  const total = cartSubtotal() + fee;
  $('#sum-fee').textContent = ful === 'pickup' ? 'Free (pickup)' : fee > 0 ? money(fee) : 'Paid to rider';
  $('#sum-total').textContent = money(total);
  $('#pay-btn span').textContent = `Pay ${money(total)}`;
  $('#address-fields').hidden = ful === 'pickup';
  $('#ful-note').textContent = ful === 'pickup' ? state.settings.pickup_note || '' : state.settings.delivery_note || '';
}

let paystackLoader;
function loadPaystack() {
  paystackLoader ||= new Promise((resolve, reject) => {
    if (window.PaystackPop) return resolve(window.PaystackPop);
    const s = document.createElement('script');
    s.src = 'https://js.paystack.co/v2/inline.js';
    s.onload = () => resolve(window.PaystackPop);
    s.onerror = () => { paystackLoader = null; reject(new Error('Paystack failed to load')); };
    document.head.appendChild(s);
  });
  return paystackLoader;
}

function openPaystack(session) {
  return loadPaystack().then((PaystackPop) => {
    const popup = new PaystackPop();
    popup.resumeTransaction(session.access_code, {
      onSuccess: () => { location.hash = `#/order/${session.reference}`; },
      onCancel: () => {
        toast('Payment cancelled. Your bag is saved.');
        showRetry(session);
      },
      onError: (e) => {
        toast(e?.message || 'Could not open Paystack. Redirecting…', 'error');
        location.href = session.authorization_url;
      },
    });
  }).catch(() => { location.href = session.authorization_url; });
}

function showRetry(session) {
  const box = $('#retry-box');
  if (!box) return;
  box.innerHTML = `<div class="notice">
    <p>Order <b>${esc(session.reference)}</b> is waiting for payment.</p>
    <div class="row-actions"><button type="button" class="btn btn-sm btn-primary" id="retry-pay">Try again</button>
    <a class="btn btn-sm btn-outline" href="#/order/${esc(session.reference)}">I've paid</a></div></div>`;
  $('#retry-pay').onclick = () => openPaystack(session);
}

async function submitCheckout(e) {
  e.preventDefault();
  const form = e.target;
  const f = Object.fromEntries(new FormData(form));
  checkoutDraft.set({ name: f.name, phone: f.phone, email: f.email, address: f.address, city: f.city, fulfilment: f.fulfilment });

  const problems = [];
  if ((f.name || '').trim().length < 2) problems.push('name');
  if ((f.phone || '').replace(/\D/g, '').length < 9) problems.push('phone');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((f.email || '').trim())) problems.push('email');
  if (f.fulfilment === 'delivery' && (f.address || '').trim().length < 3) problems.push('address');
  $$('.field', form).forEach((el) => el.classList.remove('invalid'));
  if (problems.length) {
    problems.forEach((n) => form[n]?.closest('.field')?.classList.add('invalid'));
    form[problems[0]]?.focus();
    toast(`Please check your ${problems.join(', ')}.`, 'error');
    return;
  }
  const bad = cartLines().find((l) => l.product.stock < l.qty);
  if (bad) { toast(`Only ${bad.product.stock} of "${bad.product.name}" available.`, 'error'); return; }

  const btn = $('#pay-btn');
  btn.disabled = true;
  btn.classList.add('loading');
  try {
    const session = await startCheckout({
      items: cart.items(),
      fulfilment: f.fulfilment,
      customer: { name: f.name, phone: f.phone, email: f.email, address: f.address, city: f.city, note: f.note },
      callback_url: `${location.origin}${location.pathname}`,
    });
    sessionStorage.setItem('fl_pending', JSON.stringify(session));
    myOrders.save({ reference: session.reference, total: session.total, status: 'pending' });
    await openPaystack(session);
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.classList.remove('loading');
  }
}

const STEPS = [
  ['paid', 'Payment received'],
  ['processing', 'Preparing your order'],
  ['shipped', 'On the way / ready for pickup'],
  ['delivered', 'Delivered'],
];

function timeline(status) {
  if (status === 'cancelled') return '<p class="stock out">This order was cancelled. Please contact us on WhatsApp.</p>';
  const idx = STEPS.findIndex(([s]) => s === status);
  return `<ol class="timeline">${STEPS.map(([, label], i) =>
    `<li class="${i <= idx ? 'done' : ''}${i === idx ? ' current' : ''}"><span>${i <= idx ? icon.check : ''}</span>${label}</li>`).join('')}</ol>`;
}

function orderSummaryHTML(o) {
  return `<div class="summary">
    ${(o.items || []).map((i) => `<div class="sum-row"><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
    <div class="sum-row"><span>${o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</span><span>${Number(o.delivery_fee) ? money(o.delivery_fee) : o.fulfilment === 'pickup' ? 'Free' : 'Paid to rider'}</span></div>
    <div class="sum-row total"><span>Total paid</span><b>${money(o.total)}</b></div>
  </div>`;
}

function orderView(ref) {
  setTitle('Order');
  setTimeout(() => confirmOrder(ref), 0);
  return `<section class="section narrow center" id="order-box">
    <div class="spinner"></div><h1 class="page-title">Confirming your payment…</h1>
    <p class="muted">Please don't close this page.</p></section>`;
}

async function confirmOrder(ref, attempt = 0) {
  const box = $('#order-box');
  if (!box) return;
  try {
    const o = await verifyPayment(ref);
    if (!$('#order-box')) return;
    myOrders.save(o);
    if (o.status === 'pending') {
      if (attempt < 3) { setTimeout(() => confirmOrder(ref, attempt + 1), 2500); return; }
      const pending = JSON.parse(sessionStorage.getItem('fl_pending') || 'null');
      box.innerHTML = `<h1 class="page-title">Payment not completed</h1>
        <p class="muted">We haven't received payment for order <b>${esc(ref)}</b> yet. If you were charged, tap “Check again” in a minute.</p>
        <div class="row-actions center">
          ${pending?.reference === ref ? '<button class="btn btn-primary" id="retry-pay">Pay now</button>' : ''}
          <button class="btn btn-outline" id="check-again">Check again</button>
          <a class="btn btn-outline" href="${waLink(`Hi, I need help with order ${ref}`)}" target="_blank" rel="noopener">${icon.whatsapp} Help</a>
        </div>`;
      $('#check-again').onclick = () => { box.innerHTML = '<div class="spinner"></div>'; confirmOrder(ref, 3); };
      if ($('#retry-pay')) $('#retry-pay').onclick = () => openPaystack(pending);
      return;
    }
    const pending = JSON.parse(sessionStorage.getItem('fl_pending') || 'null');
    if (pending?.reference === ref) { cart.clear(); sessionStorage.removeItem('fl_pending'); }
    box.innerHTML = `<div class="success-badge">${icon.check}</div>
      <h1 class="page-title">Thank you${o.customer_name ? `, ${esc(o.customer_name.split(' ')[0])}` : ''}!</h1>
      <p>Your order <b>${esc(o.reference)}</b> is confirmed.</p>
      <p class="muted">We'll contact you on WhatsApp ${o.fulfilment === 'pickup' ? 'when it is ready for pickup' : 'to arrange delivery'}.</p>
      ${timeline(o.status)}
      ${orderSummaryHTML(o)}
      <div class="row-actions center">
        <a class="btn btn-primary" href="#/shop">Continue shopping</a>
        <a class="btn btn-outline" href="${waLink(`Hi ${S.name}, I just placed order ${o.reference}.`)}" target="_blank" rel="noopener">${icon.whatsapp} Message us</a>
      </div>`;
    fetchProducts().then((p) => { state.products = p; }).catch(() => {});
  } catch (err) {
    box.innerHTML = `<h1 class="page-title">We couldn't check this order</h1><p class="muted">${esc(err.message)}</p>
      <button class="btn btn-primary" id="check-again">Try again</button>`;
    $('#check-again').onclick = () => { box.innerHTML = '<div class="spinner"></div>'; confirmOrder(ref, 3); };
  }
}

function trackView(params) {
  setTitle('Track order');
  const mine = myOrders.list();
  const ref = params.get('ref') || '';
  return `<section class="section narrow">
    <h1 class="page-title">Track your order</h1>
    <form id="track-form" class="card-form">
      <label class="field"><span>Order reference</span><input name="ref" placeholder="FL-251211-ABCDE" required value="${esc(ref)}" autocapitalize="characters"></label>
      <label class="field"><span>Phone number used</span><input name="phone" type="tel" required value="${esc(checkoutDraft.get().phone)}"></label>
      <button class="btn btn-primary btn-block">Track</button>
    </form>
    <div id="track-result"></div>
    ${mine.length ? `<h3 class="mt">Orders on this device</h3><div class="order-list">
      ${mine.map((o) => `<a class="order-item" href="#/track?ref=${esc(o.reference)}" data-fill="${esc(o.reference)}"><b>${esc(o.reference)}</b><span class="muted small">${fmtDate(o.created_at)}</span><span>${money(o.total)}</span></a>`).join('')}
    </div>` : ''}
  </section>`;
}

async function submitTrack(e) {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const out = $('#track-result');
  out.innerHTML = '<div class="spinner"></div>';
  try {
    const o = await trackOrder(f.ref, f.phone);
    if (!o) { out.innerHTML = '<p class="warn">No order found with that reference and phone number.</p>'; return; }
    out.innerHTML = `<div class="track-card"><h3>${esc(o.reference)}</h3><p class="muted small">Placed ${fmtDate(o.created_at)}</p>
      ${o.status === 'pending' ? '<p class="warn">Awaiting payment.</p>' : timeline(o.status)}${orderSummaryHTML(o)}</div>`;
  } catch (err) {
    out.innerHTML = `<p class="warn">${esc(err.message)}</p>`;
  }
}

function wishlistView() {
  setTitle('Wishlist');
  const list = wishlist.ids().map(byId).filter(Boolean);
  return `<section class="section"><h1 class="page-title">Wishlist</h1>
    ${state.loaded && !list.length ? `<div class="empty">${icon.heart}<p>Tap the heart on any product to save it here.</p><a class="btn btn-primary" href="#/shop">Browse products</a></div>` : grid(list)}
  </section>`;
}

// ================================================================ router
function route() {
  const hash = location.hash.slice(1) || '/';
  const [path, qs] = hash.split('?');
  const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  const r = parts[0] || '';
  let html;
  switch (r) {
    case '': html = homeView(); break;
    case 'shop': html = shopView(params); break;
    case 'p': html = productView(decodeURIComponent(parts[1] || '')); break;
    case 'cart': html = cartView(); break;
    case 'checkout': html = checkoutView(); break;
    case 'order': html = orderView(decodeURIComponent(parts[1] || '')); break;
    case 'track': html = trackView(params); break;
    case 'wishlist': html = wishlistView(); break;
    default: html = homeView();
  }
  view.innerHTML = html;
  document.body.dataset.route = r || 'home';
  $$('.tabbar a, .nav a').forEach((a) => {
    const target = a.getAttribute('href').slice(2).split('?')[0];
    a.classList.toggle('active', target === r || (r === 'p' && target === 'shop') || (r === 'checkout' && target === 'cart'));
  });
  if (r === 'checkout') updateCheckoutTotals();
  if (r === 'track' && params.get('ref') && $('#track-form').phone.value) $('#track-form').requestSubmit();
}

function rerender() {
  const y = window.scrollY;
  const r = (location.hash.slice(2).split(/[/?]/)[0]) || '';
  if (r === 'order') return; // never re-run verification on data refresh
  if (r === 'checkout' && $('#checkout-form')) { updateCheckoutTotals(); return; }
  route();
  window.scrollTo(0, y);
}

function updateBadges() {
  const n = cart.count();
  $$('[data-cart-count]').forEach((el) => { el.textContent = n; el.hidden = n === 0; });
  const w = wishlist.ids().length;
  $$('[data-wish-count]').forEach((el) => { el.textContent = w; el.hidden = w === 0; });
}

// ================================================================ events
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  const d = t.dataset;

  if (d.add) {
    const p = byId(d.add);
    if (!p) return;
    if (cart.qty(p.id) + 1 > p.stock) { toast(`Only ${p.stock} available.`, 'error'); return; }
    cart.add(p.id, 1);
    toast(`Added “${p.name}” to your bag`);
    t.classList.add('pulse'); setTimeout(() => t.classList.remove('pulse'), 400);
  } else if (d.addQty || d.buy) {
    const id = d.addQty || d.buy;
    const p = byId(id);
    const qty = Math.max(1, parseInt($('[data-pqty] input')?.value, 10) || 1);
    if (cart.qty(id) + qty > p.stock) { toast(`Only ${p.stock} available.`, 'error'); return; }
    cart.add(id, qty);
    if (d.buy) location.hash = '#/checkout';
    else toast(`Added ${qty} × “${p.name}” to your bag`);
  } else if (d.wish) {
    const on = wishlist.toggle(d.wish);
    toast(on ? 'Saved to wishlist' : 'Removed from wishlist');
  } else if (d.remove) {
    cart.remove(d.remove);
  } else if (d.step) {
    const box = t.closest('.stepper');
    const input = $('input', box);
    const max = Number(input.max) || 99;
    const v = Math.min(max, Math.max(box.dataset.line ? 0 : 1, (parseInt(input.value, 10) || 1) + Number(d.step)));
    input.value = v;
    if (box.dataset.line) cart.set(box.dataset.line, v);
    else $('[data-step="1"]', box).disabled = v >= max;
  } else if (d.cat !== undefined && t.classList.contains('chip')) {
    state.shop.c = d.cat;
    $$('.chip').forEach((c) => c.classList.toggle('on', c === t));
    $('.page-title').textContent = d.cat || 'All products';
    $('#shop-results').innerHTML = shopResults();
    syncShopUrl();
  } else if (d.slide !== undefined) {
    const track = $('#gallery');
    track.scrollTo({ left: track.clientWidth * Number(d.slide), behavior: 'smooth' });
  } else if (d.share) {
    const p = byId(d.share);
    const url = `${location.origin}${location.pathname}#/p/${p.id}`;
    if (navigator.share) navigator.share({ title: p.name, text: `${p.name} at ${S.name}`, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => toast('Link copied'));
  } else if (t.id === 'install-btn') {
    installApp();
  }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'shop-sort') { state.shop.sort = t.value; $('#shop-results').innerHTML = shopResults(); syncShopUrl(); }
  if (t.name === 'fulfilment') updateCheckoutTotals();
  if (t.matches('.stepper input')) {
    const box = t.closest('.stepper');
    const v = Math.min(Number(t.max) || 99, Math.max(1, parseInt(t.value, 10) || 1));
    t.value = v;
    if (box.dataset.line) cart.set(box.dataset.line, v);
  }
});

let searchTimer;
document.addEventListener('input', (e) => {
  if (e.target.id !== 'shop-q') return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.shop.q = e.target.value.trim();
    $('#shop-results').innerHTML = shopResults();
    syncShopUrl();
  }, 180);
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'checkout-form') submitCheckout(e);
  else if (e.target.id === 'track-form') submitTrack(e);
  else if (e.target.id === 'header-search') {
    e.preventDefault();
    const q = new FormData(e.target).get('q').trim();
    location.hash = `#/shop${q ? `?q=${encodeURIComponent(q)}` : ''}`;
  }
});

document.addEventListener('scroll', (e) => {
  if (e.target.id !== 'gallery') return;
  const i = Math.round(e.target.scrollLeft / e.target.clientWidth);
  $$('.thumb').forEach((b, j) => b.classList.toggle('on', i === j));
}, true);

window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
window.addEventListener('store:change', (e) => {
  updateBadges();
  if (e.detail === 'fl_cart' || e.detail === 'fl_wish') rerender();
});
window.addEventListener('storage', () => { updateBadges(); rerender(); });

// ================================================================ install (PWA)
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $$('.install-slot').forEach((el) => { el.hidden = false; });
});

function installApp() {
  if (installPrompt) {
    installPrompt.prompt();
    installPrompt.userChoice.finally(() => { installPrompt = null; $$('.install-slot').forEach((el) => { el.hidden = true; }); });
  } else {
    toast('On iPhone: tap Share, then “Add to Home Screen”.');
  }
}

function setupIOSInstallHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !standalone) $$('.install-slot').forEach((el) => { el.hidden = false; });
}

// ================================================================ boot
async function boot() {
  // Return from Paystack redirect (fallback flow): ?reference=FL-...
  const qs = new URLSearchParams(location.search);
  const ref = qs.get('reference') || qs.get('trxref');
  if (ref) history.replaceState(null, '', `${location.pathname}#/order/${encodeURIComponent(ref)}`);

  if (isDemo) $('#demo-banner').hidden = false;
  $$('[data-social]').forEach((a) => {
    const k = a.dataset.social;
    a.href = k === 'whatsapp' ? `https://wa.me/${S.whatsapp}` : S[k] || a.href;
  });
  $('#year').textContent = new Date().getFullYear();
  updateBadges();
  setupIOSInstallHint();
  route();

  const [products, settings] = await Promise.allSettled([fetchProducts(), fetchSettings()]);
  if (settings.status === 'fulfilled' && settings.value) {
    state.settings = settings.value;
    const ann = $('#announcement');
    ann.textContent = settings.value.announcement || '';
    ann.hidden = !settings.value.announcement;
  }
  if (products.status === 'fulfilled') {
    state.products = products.value;
    state.loaded = true;
    rerender();
  } else if (!state.loaded) {
    view.innerHTML = `<section class="section empty"><h1 class="page-title">Can't load products</h1>
      <p class="muted">Check your internet connection and try again.</p><button class="btn btn-primary" onclick="location.reload()">Retry</button></section>`;
  }
  updateBadges();
}

boot();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
