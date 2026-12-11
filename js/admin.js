import { CONFIG } from './config.js';
import { isDemo, getClient } from './api.js';
import { $, $$, esc, money, toast, fmtDate, icon, productImage } from './ui.js';

const app = $('#app');
const dialog = $('#dialog');
const BUCKET = 'product-images';
const CATEGORY_SUGGESTIONS = ['Arabian Perfumes', 'Designer Perfumes', 'Niche Perfumes', 'Skin Care', 'Body Care', 'Gift Sets', 'Body Mists', 'Oils & Attar'];
const STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];
const STATUS_LABEL = {
  pending: 'Awaiting payment', paid: 'Paid · new', processing: 'Processing',
  shipped: 'Shipped / ready', delivered: 'Delivered', cancelled: 'Cancelled',
};

let sb;
let state = { tab: 'dashboard', products: [], orders: [], settings: null, orderFilter: 'open', productFilter: 'all', productQ: '', orderQ: '' };

// ================================================================= helpers
const statusPill = (s) => `<span class="pill pill-${s}">${STATUS_LABEL[s] || s}</span>`;

function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `233${d.slice(1)}`;
  else if (d.length === 9) d = `233${d}`;
  return d;
}

function waOrderLink(o, kind) {
  const first = (o.customer_name || '').split(' ')[0];
  const msgs = {
    hello: `Hi ${first}, this is ${CONFIG.STORE.name}. Thank you for your order ${o.reference}! `,
    shipped: o.fulfilment === 'pickup'
      ? `Hi ${first}, your ${CONFIG.STORE.name} order ${o.reference} is ready for pickup at ${CONFIG.STORE.location}. `
      : `Hi ${first}, your ${CONFIG.STORE.name} order ${o.reference} is on the way! `,
  };
  return `https://wa.me/${waNumber(o.customer_phone)}?text=${encodeURIComponent(msgs[kind] || msgs.hello)}`;
}

function storagePath(url) {
  const marker = `/object/public/${BUCKET}/`;
  const i = String(url).indexOf(marker);
  return i >= 0 ? decodeURIComponent(url.slice(i + marker.length)) : null;
}

async function removeImages(urls) {
  const paths = urls.map(storagePath).filter(Boolean);
  if (paths.length) await sb.storage.from(BUCKET).remove(paths);
}

/** Resize + convert photos before upload so the free 1 GB lasts a long time. */
async function compressImage(file, max = 1400, quality = 0.84) {
  const img = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Could not read ${file.name}`)); };
    im.src = url;
  });
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const toBlob = (type) => new Promise((r) => canvas.toBlob(r, type, quality));
  let blob = await toBlob('image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg');
  return blob;
}

async function uploadImage(file) {
  const blob = await compressImage(file);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

function confirmDialog(message, okLabel = 'Delete') {
  return new Promise((resolve) => {
    dialog.innerHTML = `<form method="dialog" class="dialog-body small-dialog">
      <p>${esc(message)}</p>
      <div class="dialog-actions"><button class="btn btn-outline" value="no">Cancel</button><button class="btn btn-primary" value="yes">${esc(okLabel)}</button></div>
    </form>`;
    dialog.onclose = () => resolve(dialog.returnValue === 'yes');
    dialog.showModal();
  });
}

// ================================================================== screens
function setupScreen() {
  app.innerHTML = `<div class="auth-card">
    <img src="assets/logo.png" alt="" width="72" height="72" class="auth-logo">
    <h1>Admin setup needed</h1>
    <p>The shop is running in <b>demo mode</b>. To manage real products and orders:</p>
    <ol>
      <li>Create a free project at <b>supabase.com</b>.</li>
      <li>Run <code>supabase/schema.sql</code> in the SQL editor.</li>
      <li>Paste the project URL and anon key into <code>js/config.js</code>.</li>
      <li>Deploy the <code>paystack</code> function and add the Paystack secret key.</li>
    </ol>
    <p class="muted small">Full step-by-step guide: README.md</p>
    <a class="btn btn-primary btn-block" href="./">Back to shop</a>
  </div>`;
}

function loginScreen(message = '') {
  app.innerHTML = `<form class="auth-card" id="login-form">
    <img src="assets/logo.png" alt="" width="72" height="72" class="auth-logo">
    <h1>Fendy's Lux Admin</h1>
    <p class="muted">Sign in to manage your shop.</p>
    ${message ? `<p class="notice">${esc(message)}</p>` : ''}
    <label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>
    <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn btn-primary btn-block btn-lg" id="login-btn">Sign in</button>
    <button type="button" class="btn btn-link btn-block" id="forgot">Forgot password?</button>
    <a class="btn btn-link btn-block" href="./">← Back to shop</a>
  </form>`;
  $('#login-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#login-btn');
    btn.classList.add('loading');
    const f = Object.fromEntries(new FormData(e.target));
    const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    btn.classList.remove('loading');
    if (error) toast(error.message, 'error');
  };
  $('#forgot').onclick = async () => {
    const email = $('#login-form').email.value.trim();
    if (!email) { toast('Type your email first', 'error'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
    toast(error ? error.message : 'Check your email for a reset link.');
  };
}

function newPasswordScreen() {
  app.innerHTML = `<form class="auth-card" id="pw-form">
    <img src="assets/logo.png" alt="" width="72" height="72" class="auth-logo">
    <h1>Set a new password</h1>
    <label class="field"><span>New password</span><input name="password" type="password" minlength="8" autocomplete="new-password" required></label>
    <button class="btn btn-primary btn-block btn-lg">Save password</button>
  </form>`;
  $('#pw-form').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: e.target.password.value });
    if (error) toast(error.message, 'error');
    else { toast('Password updated'); start(); }
  };
}

function shell() {
  const tabs = [
    ['dashboard', 'Dashboard', icon.home],
    ['products', 'Products', icon.shop],
    ['orders', 'Orders', icon.receipt],
    ['settings', 'Settings', icon.sparkle],
  ];
  app.innerHTML = `
  <header class="admin-top">
    <a class="brand" href="./" target="_blank" rel="noopener"><img class="logo-img" src="assets/logo.png" alt="" width="36" height="36"><span class="brand-name">Fendy's <em>Lux</em></span><span class="tag">Admin</span></a>
    <div class="admin-top-actions">
      <a class="btn btn-sm btn-outline desktop-inline" href="./" target="_blank" rel="noopener">View shop</a>
      <button class="btn btn-sm btn-outline" id="logout">Sign out</button>
    </div>
  </header>
  <nav class="admin-tabs">
    ${tabs.map(([k, label, ic]) => `<button data-tab="${k}" class="${state.tab === k ? 'on' : ''}">${ic}<span>${label}</span>${k === 'orders' ? '<i class="count" id="open-count" hidden></i>' : ''}</button>`).join('')}
  </nav>
  <main id="admin-view" class="admin-main"></main>`;
  $('#logout').onclick = () => sb.auth.signOut();
  $$('[data-tab]').forEach((b) => {
    b.onclick = () => {
      state.tab = b.dataset.tab;
      $$('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
      renderTab();
      window.scrollTo(0, 0);
    };
  });
}

function updateOpenCount() {
  const n = state.orders.filter((o) => o.status === 'paid').length;
  const el = $('#open-count');
  if (el) { el.textContent = n; el.hidden = !n; }
}

function renderTab() {
  const v = $('#admin-view');
  if (!v) return;
  ({ dashboard, products: productsTab, orders: ordersTab, settings: settingsTab })[state.tab](v);
  updateOpenCount();
}

// ================================================================ dashboard
function dashboard(v) {
  const paid = state.orders.filter((o) => !['pending', 'cancelled'].includes(o.status));
  const today = new Date().toDateString();
  const month = new Date().toISOString().slice(0, 7);
  const sum = (list) => list.reduce((s, o) => s + Number(o.total), 0);
  const todays = paid.filter((o) => new Date(o.paid_at || o.created_at).toDateString() === today);
  const months = paid.filter((o) => (o.paid_at || o.created_at).slice(0, 7) === month);
  const open = state.orders.filter((o) => ['paid', 'processing', 'shipped'].includes(o.status));
  const low = state.products.filter((p) => p.active && p.stock <= 3).sort((a, b) => a.stock - b.stock);

  v.innerHTML = `
  <div class="admin-head"><h1>Hello 👋</h1><button class="btn btn-sm btn-outline" id="refresh">Refresh</button></div>
  <div class="stats">
    <div class="stat"><span>Sales today</span><b>${money(sum(todays))}</b><small>${todays.length} order${todays.length === 1 ? '' : 's'}</small></div>
    <div class="stat"><span>This month</span><b>${money(sum(months))}</b><small>${months.length} order${months.length === 1 ? '' : 's'}</small></div>
    <div class="stat accent"><span>To fulfil</span><b>${open.length}</b><small>paid, processing or shipped</small></div>
    <div class="stat"><span>Products</span><b>${state.products.filter((p) => p.active).length}</b><small>${low.length} low on stock</small></div>
  </div>
  <div class="admin-cols">
    <section class="panel">
      <div class="panel-head"><h2>Orders to fulfil</h2><button class="link-btn" data-goto="orders">See all</button></div>
      ${open.length ? open.slice(0, 6).map(orderRow).join('') : '<p class="muted">No open orders. 🎉</p>'}
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Low stock</h2><button class="link-btn" data-goto="products">Products</button></div>
      ${low.length ? low.slice(0, 8).map((p) => `<button class="mini-row" data-edit="${p.id}"><span class="thumb-sm">${productImage(p)}</span><span class="grow">${esc(p.name)}</span><b class="${p.stock ? 'warn-text' : 'red-text'}">${p.stock ? `${p.stock} left` : 'Sold out'}</b></button>`).join('') : '<p class="muted">All products are well stocked.</p>'}
    </section>
  </div>
  <section class="panel tip">
    <h2>Quick tips</h2>
    <ul>
      <li>New paid orders appear under <b>Orders</b>. Paystack also emails you for every payment.</li>
      <li>Add good photos on a plain background — the shop looks best with square images.</li>
      <li>Hide a product (instead of deleting) if it's temporarily unavailable.</li>
    </ul>
  </section>`;
  $('#refresh').onclick = async () => { await loadAll(); toast('Updated'); };
}

function orderRow(o) {
  return `<button class="order-row" data-order="${o.id}">
    <span class="grow"><b>${esc(o.customer_name)}</b><small class="muted">${esc(o.reference)} · ${fmtDate(o.created_at)}</small></span>
    <span class="order-row-right"><b>${money(o.total)}</b>${statusPill(o.status)}</span>
  </button>`;
}

// ================================================================= products
function productsTab(v) {
  const q = state.productQ.toLowerCase();
  const f = state.productFilter;
  const list = state.products.filter((p) => {
    if (f === 'active' && !p.active) return false;
    if (f === 'hidden' && p.active) return false;
    if (f === 'low' && p.stock > 3) return false;
    return !q || `${p.name} ${p.brand || ''} ${p.category}`.toLowerCase().includes(q);
  });
  v.innerHTML = `
  <div class="admin-head"><h1>Products</h1><button class="btn btn-primary" id="add-product">${icon.plus} Add product</button></div>
  <div class="toolbar">
    <label class="search-box">${icon.search}<input id="pq" type="search" placeholder="Search products" value="${esc(state.productQ)}"></label>
    <select id="pf">
      <option value="all" ${f === 'all' ? 'selected' : ''}>All (${state.products.length})</option>
      <option value="active" ${f === 'active' ? 'selected' : ''}>Visible in shop</option>
      <option value="hidden" ${f === 'hidden' ? 'selected' : ''}>Hidden</option>
      <option value="low" ${f === 'low' ? 'selected' : ''}>Low stock (≤3)</option>
    </select>
  </div>
  <div class="product-list">
    ${list.length ? list.map((p) => `
      <div class="prow${p.active ? '' : ' hidden-item'}">
        <button class="prow-main" data-edit="${p.id}">
          <span class="thumb-md">${productImage(p)}</span>
          <span class="grow"><b>${esc(p.name)}</b><small class="muted">${esc(p.category)}${p.size ? ` · ${esc(p.size)}` : ''}${p.featured ? ' · ★ Featured' : ''}</small>
          <span class="prow-meta"><b>${money(p.price)}</b><span class="${p.stock <= 0 ? 'red-text' : p.stock <= 3 ? 'warn-text' : 'muted'}">${p.stock <= 0 ? 'Sold out' : `${p.stock} in stock`}</span></span></span>
        </button>
        <label class="switch" title="${p.active ? 'Visible in shop' : 'Hidden from shop'}"><input type="checkbox" data-toggle="${p.id}" ${p.active ? 'checked' : ''}><span></span></label>
      </div>`).join('') : `<div class="empty"><p>${state.products.length ? 'No products match.' : 'No products yet. Tap “Add product” to create your first one.'}</p></div>`}
  </div>`;
  $('#add-product').onclick = () => productForm();
  $('#pq').oninput = (e) => { state.productQ = e.target.value; const pos = e.target.selectionStart; productsTab(v); const el = $('#pq'); el.focus(); el.setSelectionRange(pos, pos); };
  $('#pf').onchange = (e) => { state.productFilter = e.target.value; productsTab(v); };
}

function productForm(p = null) {
  const isNew = !p;
  const data = p ? { ...p, images: [...(p.images || [])] } : { name: '', brand: '', category: '', size: '', description: '', price: '', compare_at_price: '', stock: 1, images: [], featured: false, active: true };
  const uploaded = []; // uploaded during this edit session
  const cats = [...new Set([...CATEGORY_SUGGESTIONS, ...state.products.map((x) => x.category)])];

  dialog.innerHTML = `<form class="dialog-body" id="pform" novalidate>
    <div class="dialog-head"><h2>${isNew ? 'Add product' : 'Edit product'}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon.close}</button></div>
    <div class="dialog-scroll">
      <div class="img-manager">
        <div class="img-list" id="img-list"></div>
        <label class="img-add">${icon.plus}<span>Add photos</span><input type="file" accept="image/*" multiple id="img-input" hidden></label>
      </div>
      <p class="muted small">First photo is the cover. Tap a photo to make it the cover.</p>
      <label class="field"><span>Product name *</span><input name="name" required value="${esc(data.name)}" placeholder="e.g. Oud Royale Eau de Parfum"></label>
      <div class="two">
        <label class="field"><span>Category *</span><input name="category" list="cat-list" required value="${esc(data.category)}" placeholder="Arabian Perfumes"></label>
        <label class="field"><span>Brand</span><input name="brand" value="${esc(data.brand || '')}" placeholder="Optional"></label>
      </div>
      <datalist id="cat-list">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="three">
        <label class="field"><span>Price (GH₵) *</span><input name="price" type="number" inputmode="decimal" min="0" step="0.01" required value="${esc(data.price)}"></label>
        <label class="field"><span>Old price</span><input name="compare_at_price" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(data.compare_at_price ?? '')}" placeholder="For sales"></label>
        <label class="field"><span>Stock *</span><input name="stock" type="number" inputmode="numeric" min="0" step="1" required value="${esc(data.stock)}"></label>
      </div>
      <label class="field"><span>Size</span><input name="size" value="${esc(data.size || '')}" placeholder="e.g. 100ml, 250g"></label>
      <label class="field"><span>Description</span><textarea name="description" rows="5" placeholder="Scent notes, how to use, ingredients…">${esc(data.description || '')}</textarea></label>
      <label class="check"><input type="checkbox" name="active" ${data.active ? 'checked' : ''}> <span><b>Visible in shop</b><small class="muted">Untick to hide without deleting</small></span></label>
      <label class="check"><input type="checkbox" name="featured" ${data.featured ? 'checked' : ''}> <span><b>Featured</b><small class="muted">Show on the home page</small></span></label>
    </div>
    <div class="dialog-actions">
      ${isNew ? '' : `<button type="button" class="btn btn-outline danger" id="del-product">${icon.trash} Delete</button>`}
      <span class="grow"></span>
      <button type="button" class="btn btn-outline" data-close>Cancel</button>
      <button class="btn btn-primary" id="save-product">Save</button>
    </div>
  </form>`;

  const renderImages = () => {
    $('#img-list').innerHTML = data.images.map((url, i) => `
      <div class="img-item${i === 0 ? ' cover' : ''}">
        <button type="button" data-cover="${i}" aria-label="Make cover"><img src="${esc(url)}" alt=""></button>
        <button type="button" class="img-x" data-rm="${i}" aria-label="Remove photo">${icon.close}</button>
        ${i === 0 ? '<span>Cover</span>' : ''}
      </div>`).join('');
  };
  renderImages();

  const form = $('#pform');
  let busy = 0;
  $('#img-input').onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    for (const file of files) {
      busy++;
      const ph = document.createElement('div');
      ph.className = 'img-item uploading';
      ph.innerHTML = '<div class="spinner"></div>';
      $('#img-list').appendChild(ph);
      try {
        const url = await uploadImage(file);
        uploaded.push(url);
        data.images.push(url);
      } catch (err) {
        toast(`Upload failed: ${err.message}`, 'error');
      } finally {
        busy--;
        renderImages();
      }
    }
  };
  $('#img-list').onclick = (e) => {
    const rm = e.target.closest('[data-rm]');
    const cover = e.target.closest('[data-cover]');
    if (rm) { data.images.splice(Number(rm.dataset.rm), 1); renderImages(); }
    else if (cover) { const [img] = data.images.splice(Number(cover.dataset.cover), 1); data.images.unshift(img); renderImages(); }
  };

  let saved = false;
  const close = () => dialog.close();
  $$('[data-close]', dialog).forEach((b) => { b.onclick = close; });
  dialog.onclose = () => {
    if (!saved) removeImages(uploaded.filter((u) => !(p?.images || []).includes(u))).catch(() => {});
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) { toast('Please wait for photos to finish uploading'); return; }
    const f = Object.fromEntries(new FormData(form));
    const row = {
      name: f.name.trim(),
      category: f.category.trim(),
      brand: f.brand.trim() || null,
      size: f.size.trim() || null,
      description: f.description.trim() || null,
      price: Number(f.price),
      compare_at_price: f.compare_at_price ? Number(f.compare_at_price) : null,
      stock: Math.max(0, parseInt(f.stock, 10) || 0),
      active: !!f.active,
      featured: !!f.featured,
      images: data.images,
    };
    $$('.field', form).forEach((el) => el.classList.remove('invalid'));
    const bad = [];
    if (!row.name) bad.push('name');
    if (!row.category) bad.push('category');
    if (!(row.price >= 0) || f.price === '') bad.push('price');
    if (bad.length) { bad.forEach((n) => form[n].closest('.field').classList.add('invalid')); form[bad[0]].focus(); return; }

    const btn = $('#save-product');
    btn.classList.add('loading');
    const res = isNew
      ? await sb.from('products').insert(row).select().single()
      : await sb.from('products').update(row).eq('id', p.id).select().single();
    btn.classList.remove('loading');
    if (res.error) { toast(res.error.message, 'error'); return; }
    saved = true;
    if (!isNew) removeImages(p.images.filter((u) => !row.images.includes(u))).catch(() => {});
    if (isNew) state.products.unshift(res.data);
    else state.products = state.products.map((x) => (x.id === p.id ? res.data : x));
    close();
    toast(isNew ? 'Product added' : 'Product saved');
    renderTab();
  };

  if (!isNew) {
    $('#del-product').onclick = async () => {
      dialog.close();
      if (!(await confirmDialog(`Delete “${p.name}” permanently? Tip: you can hide it instead.`))) { productForm(p); return; }
      const { error } = await sb.from('products').delete().eq('id', p.id);
      if (error) { toast(error.message, 'error'); return; }
      removeImages(p.images || []).catch(() => {});
      state.products = state.products.filter((x) => x.id !== p.id);
      toast('Product deleted');
      renderTab();
    };
  }
  dialog.showModal();
}

// =================================================================== orders
const ORDER_FILTERS = {
  open: ['Open', (o) => ['paid', 'processing', 'shipped'].includes(o.status)],
  all: ['All paid', (o) => o.status !== 'pending'],
  delivered: ['Delivered', (o) => o.status === 'delivered'],
  pending: ['Unpaid', (o) => o.status === 'pending'],
  cancelled: ['Cancelled', (o) => o.status === 'cancelled'],
};

function ordersTab(v) {
  const q = state.orderQ.toLowerCase();
  const list = state.orders.filter(ORDER_FILTERS[state.orderFilter][1]).filter((o) =>
    !q || `${o.reference} ${o.customer_name} ${o.customer_phone} ${o.customer_email}`.toLowerCase().includes(q));
  v.innerHTML = `
  <div class="admin-head"><h1>Orders</h1><button class="btn btn-sm btn-outline" id="refresh">Refresh</button></div>
  <div class="chips">${Object.entries(ORDER_FILTERS).map(([k, [label, fn]]) =>
    `<button class="chip${state.orderFilter === k ? ' on' : ''}" data-of="${k}">${label} <small>${state.orders.filter(fn).length}</small></button>`).join('')}</div>
  <label class="search-box">${icon.search}<input id="oq" type="search" placeholder="Search name, phone or reference" value="${esc(state.orderQ)}"></label>
  <div class="orders">${list.length ? list.map(orderRow).join('') : '<div class="empty"><p>No orders here.</p></div>'}</div>
  ${state.orderFilter === 'pending' ? '<p class="muted small">Unpaid orders are customers who started checkout but did not finish paying. You can ignore them or WhatsApp them.</p>' : ''}`;
  $$('[data-of]').forEach((b) => { b.onclick = () => { state.orderFilter = b.dataset.of; ordersTab(v); }; });
  $('#oq').oninput = (e) => { state.orderQ = e.target.value; const pos = e.target.selectionStart; ordersTab(v); const el = $('#oq'); el.focus(); el.setSelectionRange(pos, pos); };
  $('#refresh').onclick = async () => { await loadAll(); toast('Updated'); };
}

function orderDetail(o) {
  dialog.innerHTML = `<div class="dialog-body">
    <div class="dialog-head"><div><h2>${esc(o.reference)}</h2><small class="muted">${fmtDate(o.created_at)}</small></div><button class="icon-btn" data-close aria-label="Close">${icon.close}</button></div>
    <div class="dialog-scroll">
      <div class="status-row">${statusPill(o.status)}${o.paid_at ? `<small class="muted">Paid ${fmtDate(o.paid_at)}${o.paystack?.channel ? ` · ${esc(o.paystack.channel.replace('_', ' '))}` : ''}</small>` : ''}</div>
      <h3>Customer</h3>
      <p><b>${esc(o.customer_name)}</b><br>
        <a href="tel:${esc(o.customer_phone)}">${esc(o.customer_phone)}</a><br>
        <a href="mailto:${esc(o.customer_email)}">${esc(o.customer_email)}</a></p>
      <div class="row-actions">
        <a class="btn btn-sm btn-outline" href="${waOrderLink(o, 'hello')}" target="_blank" rel="noopener">${icon.whatsapp} WhatsApp</a>
        <a class="btn btn-sm btn-outline" href="tel:${esc(o.customer_phone)}">Call</a>
      </div>
      <h3>${o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</h3>
      <p>${o.fulfilment === 'pickup' ? `Customer will pick up at ${esc(CONFIG.STORE.location)}.` : `${esc(o.address || '')}${o.city ? `<br>${esc(o.city)}` : ''}`}</p>
      ${o.note ? `<h3>Note</h3><p class="note">${esc(o.note)}</p>` : ''}
      <h3>Items</h3>
      ${o.items.map((i) => `<div class="mini-row static"><span class="thumb-sm">${i.image ? `<img src="${esc(i.image)}" alt="">` : ''}</span><span class="grow">${i.qty} × ${esc(i.name)}${i.size ? ` <small class="muted">${esc(i.size)}</small>` : ''}</span><b>${money(i.price * i.qty)}</b></div>`).join('')}
      <div class="sum-row"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
      <div class="sum-row"><span>Delivery</span><span>${money(o.delivery_fee)}</span></div>
      <div class="sum-row total"><span>Total</span><b>${money(o.total)}</b></div>
      <h3>Update status</h3>
      <div class="status-buttons">
        ${STATUSES.filter((s) => s !== 'pending' || o.status === 'pending').map((s) => `<button class="chip${o.status === s ? ' on' : ''}" data-status="${s}">${STATUS_LABEL[s]}</button>`).join('')}
      </div>
      ${['processing', 'paid'].includes(o.status) ? `<a class="btn btn-sm btn-outline mt-sm" href="${waOrderLink(o, 'shipped')}" target="_blank" rel="noopener">${icon.whatsapp} Send “${o.fulfilment === 'pickup' ? 'ready for pickup' : 'on the way'}” message</a>` : ''}
    </div>
  </div>`;
  $$('[data-close]', dialog).forEach((b) => { b.onclick = () => dialog.close(); });
  $$('[data-status]', dialog).forEach((b) => {
    b.onclick = async () => {
      const s = b.dataset.status;
      if (s === o.status) return;
      if (o.status === 'pending' && s !== 'cancelled' &&
          !(await confirmAfterDialog('This order has NOT been paid through Paystack. Mark it anyway?', o))) return;
      const { data, error } = await sb.from('orders').update({ status: s }).eq('id', o.id).select().single();
      if (error) { toast(error.message, 'error'); return; }
      state.orders = state.orders.map((x) => (x.id === o.id ? data : x));
      toast(`Marked as ${STATUS_LABEL[s].toLowerCase()}`);
      renderTab();
      orderDetail(data);
    };
  });
  dialog.onclose = null;
  if (!dialog.open) dialog.showModal();
}

async function confirmAfterDialog(msg, o) {
  dialog.close();
  const ok = await confirmDialog(msg, 'Yes, mark it');
  if (!ok) orderDetail(o);
  return ok;
}

// ================================================================= settings
function settingsTab(v) {
  const s = state.settings || {};
  v.innerHTML = `
  <div class="admin-head"><h1>Settings</h1></div>
  <form class="panel" id="settings-form">
    <h2>Delivery & pickup</h2>
    <label class="field"><span>Delivery fee (GH₵)</span><input name="delivery_fee" type="number" min="0" step="0.01" value="${esc(s.delivery_fee ?? 0)}"><small class="muted">Set 0 if the customer pays the rider directly.</small></label>
    <label class="field"><span>Delivery note (shown at checkout)</span><textarea name="delivery_note" rows="2">${esc(s.delivery_note || '')}</textarea></label>
    <label class="field"><span>Pickup note (shown at checkout)</span><textarea name="pickup_note" rows="2">${esc(s.pickup_note || '')}</textarea></label>
    <h2>Announcement bar</h2>
    <label class="field"><span>Text at the top of the shop (leave empty to hide)</span><input name="announcement" value="${esc(s.announcement || '')}" placeholder="e.g. 10% off all Arabian perfumes this week!"></label>
    <button class="btn btn-primary" id="save-settings">Save settings</button>
  </form>
  <form class="panel" id="pw-form">
    <h2>Change password</h2>
    <label class="field"><span>New password</span><input name="password" type="password" minlength="8" autocomplete="new-password" required></label>
    <button class="btn btn-outline">Update password</button>
  </form>`;
  $('#settings-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const row = { delivery_fee: Number(f.delivery_fee) || 0, delivery_note: f.delivery_note.trim(), pickup_note: f.pickup_note.trim(), announcement: f.announcement.trim() || null };
    const { data, error } = await sb.from('settings').update(row).eq('id', 1).select().single();
    if (error) { toast(error.message, 'error'); return; }
    state.settings = data;
    toast('Settings saved');
  };
  $('#pw-form').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: e.target.password.value });
    toast(error ? error.message : 'Password updated', error ? 'error' : '');
    if (!error) e.target.reset();
  };
}

// ================================================================== global
app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-edit], [data-order], [data-goto]');
  if (!t) return;
  if (t.dataset.edit) productForm(state.products.find((p) => p.id === t.dataset.edit));
  else if (t.dataset.order) orderDetail(state.orders.find((o) => o.id === t.dataset.order));
  else if (t.dataset.goto) $(`[data-tab="${t.dataset.goto}"]`).click();
});

app.addEventListener('change', async (e) => {
  const id = e.target.dataset.toggle;
  if (!id) return;
  const active = e.target.checked;
  const { data, error } = await sb.from('products').update({ active }).eq('id', id).select().single();
  if (error) { toast(error.message, 'error'); e.target.checked = !active; return; }
  state.products = state.products.map((p) => (p.id === id ? data : p));
  toast(active ? 'Now visible in shop' : 'Hidden from shop');
  renderTab();
});

dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close(); // tap backdrop to close
});

async function loadAll() {
  const [p, o, s] = await Promise.all([
    sb.from('products').select('*').order('created_at', { ascending: false }),
    sb.from('orders').select('*').order('created_at', { ascending: false }).limit(1000),
    sb.from('settings').select('*').eq('id', 1).single(),
  ]);
  if (p.error || o.error) toast((p.error || o.error).message, 'error');
  state.products = p.data || [];
  state.orders = o.data || [];
  state.settings = s.data;
  const typing = document.activeElement?.matches?.('#admin-view input, #admin-view textarea');
  if (!typing) renderTab(); else updateOpenCount();
}

let started = false;
let starting = null;
function start() {
  starting ||= doStart().finally(() => { starting = null; });
  return starting;
}
async function doStart() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { started = false; loginScreen(); return; }
  const { data: admin, error } = await sb.rpc('is_admin');
  if (error || !admin) {
    loginScreen(`${session.user.email} is not an admin. Add this user to the admins table (see README).`);
    await sb.auth.signOut();
    return;
  }
  if (started) return;
  started = true;
  shell();
  renderTab();
  await loadAll();
}

async function init() {
  if (isDemo) { setupScreen(); return; }
  sb = await getClient();
  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') { started = false; newPasswordScreen(); return; }
    if (event === 'SIGNED_IN') setTimeout(start, 0);
    if (event === 'SIGNED_OUT') { started = false; loginScreen(); }
  });
  start();
  // Check for new orders every 2 minutes while the dashboard is open.
  setInterval(() => { if (started && document.visibilityState === 'visible') loadAll().catch(() => {}); }, 120000);
}

init();
