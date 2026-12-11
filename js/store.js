// Cart, wishlist and "my orders" kept on the customer's device.
const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('store:change', { detail: k }));
};

export const cart = {
  items() { return read('fl_cart', []); },
  count() { return this.items().reduce((n, i) => n + i.qty, 0); },
  qty(id) { return this.items().find((i) => i.id === id)?.qty || 0; },
  add(id, qty = 1) {
    const items = this.items();
    const it = items.find((i) => i.id === id);
    if (it) it.qty += qty; else items.push({ id, qty });
    write('fl_cart', items);
  },
  set(id, qty) {
    let items = this.items();
    if (qty <= 0) items = items.filter((i) => i.id !== id);
    else {
      const it = items.find((i) => i.id === id);
      if (it) it.qty = qty; else items.push({ id, qty });
    }
    write('fl_cart', items);
  },
  remove(id) { this.set(id, 0); },
  clear() { write('fl_cart', []); },
};

export const wishlist = {
  ids() { return read('fl_wish', []); },
  has(id) { return this.ids().includes(id); },
  toggle(id) {
    const ids = this.ids();
    const on = !ids.includes(id);
    write('fl_wish', on ? [id, ...ids] : ids.filter((x) => x !== id));
    return on;
  },
};

export const myOrders = {
  list() { return read('fl_orders', []); },
  save(order) {
    const list = this.list().filter((o) => o.reference !== order.reference);
    list.unshift({ reference: order.reference, total: order.total, status: order.status, created_at: order.created_at || new Date().toISOString() });
    write('fl_orders', list.slice(0, 30));
  },
};

export const checkoutDraft = {
  get() { return read('fl_customer', {}); },
  set(v) { write('fl_customer', v); },
};
