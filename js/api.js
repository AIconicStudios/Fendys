import { CONFIG } from './config.js';
import { DEMO_PRODUCTS, DEMO_SETTINGS } from './demo-data.js';

export const isDemo = !(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

let clientPromise = null;
export function getClient() {
  if (isDemo) return Promise.resolve(null);
  clientPromise ||= import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
    .then(({ createClient }) => createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY));
  return clientPromise;
}

const CACHE_KEY = 'fl_products_cache';

/** Products cached locally so the shop opens instantly and works offline. */
export function cachedProducts() {
  if (isDemo) return DEMO_PRODUCTS;
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || null; } catch { return null; }
}

export async function fetchProducts() {
  if (isDemo) return DEMO_PRODUCTS;
  const sb = await getClient();
  const { data, error } = await sb
    .from('products')
    .select('*')
    .eq('active', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* storage full */ }
  return data;
}

export async function fetchSettings() {
  if (isDemo) return DEMO_SETTINGS;
  const sb = await getClient();
  const { data, error } = await sb.from('settings').select('*').eq('id', 1).single();
  if (error) throw error;
  return data;
}

async function callPaystackFn(body) {
  const sb = await getClient();
  const { data, error } = await sb.functions.invoke('paystack', { body });
  if (error) {
    let message = 'Could not reach the payment server. Please try again.';
    try {
      const j = await error.context.json();
      if (j?.error) message = j.error;
    } catch { /* ignore */ }
    throw new Error(message);
  }
  return data;
}

export function startCheckout(payload) {
  if (isDemo) return Promise.reject(new Error('Payments are disabled in demo mode. Connect Supabase and Paystack to go live (see README).'));
  return callPaystackFn({ action: 'checkout', ...payload });
}

export function verifyPayment(reference) {
  return callPaystackFn({ action: 'verify', reference });
}

export async function trackOrder(reference, phone) {
  if (isDemo) throw new Error('Order tracking is disabled in demo mode.');
  const sb = await getClient();
  const { data, error } = await sb.rpc('track_order', { p_reference: reference, p_phone: phone });
  if (error) throw error;
  return data?.[0] || null;
}
