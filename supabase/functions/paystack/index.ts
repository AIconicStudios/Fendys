// Fendy's Lux — Paystack Edge Function (Supabase, Deno)
//
// One function handles three things:
//   POST {action:"checkout", items, customer, fulfilment, callback_url}
//        → re-prices the cart from the database, saves a pending order and
//          opens a Paystack transaction. Returns {reference, access_code, authorization_url}.
//   POST {action:"verify", reference}
//        → asks Paystack if the payment succeeded, marks the order paid.
//   POST from Paystack with an x-paystack-signature header (webhook)
//        → same as verify, as a safety net if the customer closes the page.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   PAYSTACK_SECRET_KEY   sk_test_... or sk_live_...
//   PAYSTACK_CURRENCY     optional, defaults to GHS
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
//
// Deploy with JWT verification OFF (the Paystack webhook cannot send one).

import { createClient } from "npm:@supabase/supabase-js@2";

const PAYSTACK_SECRET = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
const CURRENCY = Deno.env.get("PAYSTACK_CURRENCY") ?? "GHS";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

class UserError extends Error {}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function newReference() {
  const d = new Date();
  const date = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(5)))
    .map((b) => alphabet[b % alphabet.length]).join("");
  return `FL-${date}-${rand}`;
}

async function paystack(path: string, init: RequestInit = {}) {
  if (!PAYSTACK_SECRET) throw new Error("PAYSTACK_SECRET_KEY is not set");
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${PAYSTACK_SECRET}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === false) {
    throw new Error(body.message ?? `Paystack error ${res.status}`);
  }
  return body.data;
}

function publicOrder(o: Record<string, unknown>) {
  return {
    reference: o.reference,
    status: o.status,
    fulfilment: o.fulfilment,
    items: o.items,
    subtotal: o.subtotal,
    delivery_fee: o.delivery_fee,
    total: o.total,
    customer_name: o.customer_name,
    created_at: o.created_at,
    paid_at: o.paid_at,
  };
}

// ---------------------------------------------------------------- checkout
async function checkout(body: Record<string, unknown>) {
  const c = (body.customer ?? {}) as Record<string, unknown>;
  const customer = {
    name: str(c.name, 120),
    email: str(c.email, 160).toLowerCase(),
    phone: str(c.phone, 30),
    address: str(c.address, 400),
    city: str(c.city, 80),
    note: str(c.note, 500),
  };
  const fulfilment = body.fulfilment === "pickup" ? "pickup" : "delivery";

  if (customer.name.length < 2) throw new UserError("Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) throw new UserError("Please enter a valid email.");
  if (customer.phone.replace(/\D/g, "").length < 9) throw new UserError("Please enter a valid phone number.");
  if (fulfilment === "delivery" && customer.address.length < 3) throw new UserError("Please enter a delivery address.");

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const wanted = new Map<string, number>();
  for (const it of rawItems.slice(0, 50)) {
    const id = str((it as Record<string, unknown>)?.id, 64);
    const qty = Math.floor(Number((it as Record<string, unknown>)?.qty));
    if (!id || !Number.isFinite(qty) || qty < 1) continue;
    wanted.set(id, Math.min((wanted.get(id) ?? 0) + qty, 50));
  }
  if (wanted.size === 0) throw new UserError("Your cart is empty.");

  const { data: products, error } = await db
    .from("products")
    .select("id,name,price,stock,images,size,active")
    .in("id", [...wanted.keys()]);
  if (error) throw error;

  const items = [];
  let subtotal = 0;
  for (const [id, qty] of wanted) {
    const p = products?.find((x) => x.id === id);
    if (!p || !p.active) throw new UserError("An item in your cart is no longer available. Please refresh.");
    if (p.stock < qty) {
      throw new UserError(
        p.stock > 0 ? `Only ${p.stock} left of "${p.name}".` : `"${p.name}" is sold out.`,
      );
    }
    const price = Number(p.price);
    subtotal += price * qty;
    items.push({ id, name: p.name, price, qty, size: p.size, image: p.images?.[0] ?? null });
  }

  const { data: settings } = await db.from("settings").select("delivery_fee").eq("id", 1).single();
  const deliveryFee = fulfilment === "delivery" ? Number(settings?.delivery_fee ?? 0) : 0;
  subtotal = Math.round(subtotal * 100) / 100;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;
  if (total <= 0) throw new UserError("Order total must be more than zero.");

  const reference = newReference();
  const { error: insErr } = await db.from("orders").insert({
    reference,
    customer_name: customer.name,
    customer_email: customer.email,
    customer_phone: customer.phone,
    fulfilment,
    address: fulfilment === "delivery" ? customer.address : null,
    city: fulfilment === "delivery" ? customer.city : null,
    note: customer.note || null,
    items,
    subtotal,
    delivery_fee: deliveryFee,
    total,
  });
  if (insErr) throw insErr;

  let callback_url = str(body.callback_url, 500);
  if (!/^https?:\/\//.test(callback_url)) callback_url = "";

  const tx = await paystack("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: customer.email,
      amount: Math.round(total * 100), // pesewas
      currency: CURRENCY,
      reference,
      ...(callback_url ? { callback_url } : {}),
      metadata: {
        customer_name: customer.name,
        phone: customer.phone,
        fulfilment,
        custom_fields: [
          { display_name: "Customer", variable_name: "customer", value: customer.name },
          { display_name: "Phone", variable_name: "phone", value: customer.phone },
          { display_name: "Items", variable_name: "items", value: items.map((i) => `${i.qty} × ${i.name}`).join(", ") },
        ],
      },
    }),
  });

  return {
    reference,
    access_code: tx.access_code,
    authorization_url: tx.authorization_url,
    total,
  };
}

// ---------------------------------------------------------------- verify
async function verify(reference: string) {
  if (!/^FL-[A-Z0-9-]{4,30}$/.test(reference)) throw new UserError("Invalid order reference.");

  const { data: existing } = await db.from("orders").select("*").eq("reference", reference).maybeSingle();
  if (!existing) throw new UserError("Order not found.");
  if (existing.status !== "pending") return publicOrder(existing);

  const tx = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (tx.status !== "success" || tx.currency !== CURRENCY) {
    return { ...publicOrder(existing), payment_status: tx.status };
  }
  const { data: order, error } = await db.rpc("mark_order_paid", {
    p_reference: reference,
    p_amount: tx.amount,
    p_payload: {
      id: tx.id,
      channel: tx.channel,
      paid_at: tx.paid_at,
      amount: tx.amount,
      currency: tx.currency,
      fees: tx.fees,
    },
  });
  if (error) throw error;
  return publicOrder(order);
}

// ---------------------------------------------------------------- webhook
async function hmacSha512(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function webhook(raw: string, signature: string) {
  const expected = await hmacSha512(PAYSTACK_SECRET, raw);
  if (expected !== signature) return json({ ok: false }, 401);
  const event = JSON.parse(raw);
  if (event?.event === "charge.success" && typeof event.data?.reference === "string" &&
      event.data.reference.startsWith("FL-")) {
    try {
      await verify(event.data.reference);
    } catch (e) {
      console.error("webhook verify failed", e);
    }
  }
  return json({ ok: true });
}

// ---------------------------------------------------------------- router
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const signature = req.headers.get("x-paystack-signature");
    if (signature) return await webhook(await req.text(), signature);

    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case "checkout":
        return json(await checkout(body));
      case "verify":
        return json(await verify(str(body.reference, 40)));
      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
