# Fendy's Lux — online shop + app

An online shop for **Fendy's Lux** (perfumes & skin care), with:

- **Customer shop** (`index.html`): browse, search, filter by category, wishlist, bag, checkout with **Paystack** (Mobile Money & card), order tracking, WhatsApp buttons everywhere.
- **Installable app**: the same site installs on Android and iPhone home screens like a normal app (a PWA). No Play Store or App Store fees.
- **Owner dashboard** (`admin.html`): add, edit, hide or delete products, upload photos from her phone, see sales, manage orders (Paid → Processing → Shipped → Delivered), message customers on WhatsApp, and set the delivery fee and announcement bar.

**Running cost: GH₵ 0.** Everything runs on free plans. The only cost is Paystack's small fee on each successful payment.

| Part | Service | Cost |
|---|---|---|
| Website hosting | Netlify or Cloudflare Pages | Free |
| Database, photos, admin login | Supabase | Free plan (500 MB database, 1 GB photos) |
| Secure payment code | Supabase Edge Function | Free plan |
| Payments | Paystack | Fee per transaction only |

> Until steps 1–3 are done, the site runs in **demo mode** with sample products, so you can preview it right away.

---

## Before you start: tips so you don't get stuck

- **Which branch?** If the code isn't on `main` yet, merge it into `main` on GitHub first (open a Pull Request, then click Merge). Then tell Netlify to use `main`.
- **Save your edits on GitHub.** Netlify builds the site from GitHub, so a change made only on your computer won't show up. When you edit `js/config.js` (step 1.6), edit it directly on github.com (open the file → pencil icon → *Commit changes*) or push it. Netlify updates the site about a minute later.
- **What can be public and what can't:**
  - ✅ OK in `js/config.js` / GitHub: the Supabase **Project URL** and the **anon / publishable** key.
  - ❌ NEVER in GitHub: the Paystack **secret key** (`sk_...`) and the Supabase **service_role / secret** key. The Paystack secret key goes only in Supabase → Edge Functions → **Secrets**.
- **Buttons renamed?** Supabase and Paystack sometimes rename menus. If a name here doesn't match exactly, look for the closest one. The steps stay the same.
- **Stuck?** Open a new chat with Claude, point it at this README and the step you're on.

## Setup (about 30 minutes, one time)

### 1. Supabase (database + photos + login)

1. Sign up at **supabase.com** and create a **New project** (free plan). Pick the region closest to Ghana (e.g. *West EU* or *Central EU*). Save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste everything from [`supabase/schema.sql`](supabase/schema.sql) and press **Run**.
3. Create the owner's login: **Authentication → Users → Add user → Create new user**. Enter her email and a strong password, and tick **Auto Confirm User**.
4. Make that user the admin. Back in the **SQL Editor**, run (with her real email):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'her-email@example.com';
   ```
5. Stop strangers from creating accounts: **Authentication → Sign In / Providers**, then turn **off** "Allow new users to sign up".
6. Go to **Project Settings → API** (or **Data API / API Keys**). Copy the **Project URL** and the **anon public** key (it may be called the *publishable* key), and paste them into [`js/config.js`](js/config.js):
   ```js
   SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOi...',
   ```
   The anon key is safe to be public. **Never** put the *service_role* or *secret* key in this file.
7. While in `js/config.js`, also put her real Instagram and TikTok links.

### 2. Paystack

1. Sign up at **paystack.com** with the business details. You can test straight away; you need to activate the business before you can take real money.
2. In **Settings → API Keys & Webhooks**, copy the **Secret Key**. Start with the **test** key (`sk_test_...`).

### 3. Payment function (connects the shop to Paystack securely)

The secret key must never be in the website. It lives in a small Supabase function instead.

**Option A: in the browser (easiest)**
1. In Supabase, open **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly **`paystack`**. Replace the sample code with everything in [`supabase/functions/paystack/index.ts`](supabase/functions/paystack/index.ts) and click **Deploy**.
3. Open the function's **Details/Settings** and turn **OFF** "Enforce JWT Verification" (Paystack needs to reach it), then save.
4. Go to **Edge Functions → Secrets** and add:
   - `PAYSTACK_SECRET_KEY` = your `sk_test_...` key

**Option B: command line**
```bash
npx supabase login
```
```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```
```bash
npx supabase functions deploy paystack --no-verify-jwt
```
```bash
npx supabase secrets set PAYSTACK_SECRET_KEY=sk_test_xxx
```

**Webhook (recommended).** This records payments even if a customer closes their browser too early. In Paystack, go to **Settings → API Keys & Webhooks**. Set the **Webhook URL** (use the same URL for test and live) to:
```
https://YOUR-PROJECT.supabase.co/functions/v1/paystack
```

### 4. Put the site online (free)

**Netlify**
1. Sign up at **netlify.com** → **Add new site → Import an existing project → GitHub**, then choose this repository.
2. Leave the build command empty and set the publish directory to `/`. Then deploy.
3. You get a link like `fendys-lux.netlify.app` (you can rename it under *Site configuration*). From then on, every change pushed to GitHub goes live automatically.

**Cloudflare Pages** works the same way: *Workers & Pages → Create → Pages → Connect to Git*, with no build command and `/` as the output directory.

A custom domain like `fendyslux.com` is optional (about $10–15 a year). The free link works perfectly.

### 5. Test, then go live

1. Open the site, add a product in **/admin.html**, and buy it using Paystack's test card or test Mobile Money (shown in the Paystack popup in test mode).
2. Check that the order shows as **Paid** in the admin and that the stock went down.
3. When you're happy: swap `PAYSTACK_SECRET_KEY` for the **live** key (`sk_live_...`) in Supabase secrets. Done.

---

## Daily use (for the owner)

- **Admin:** open `your-site/admin.html` (there's also a small "Admin" link at the bottom of the shop). On her phone, open it and choose *Add to Home Screen* to get a one-tap dashboard.
- **Add a product:** Products → **Add product** → add photos (straight from the camera or gallery; they're resized automatically) → name, category, price, stock → Save.
- **Sale price:** put the higher price in **Old price**. The shop shows a "-X%" badge.
- **Out of stock / pause:** use the switch to hide a product, or set stock to 0 (it shows "Sold out").
- **New orders:** Orders → **Open**. Tap an order to see the customer, address and items, WhatsApp them, and update the status. Paystack also emails her for every payment.
- **Delivery fee & top banner:** Settings.

## How customers install the app

- **Android (Chrome):** open the site, then tap **Install app** (in the footer or the browser menu).
- **iPhone (Safari):** tap **Share → Add to Home Screen**.

The app opens full-screen with the Fendy's Lux icon and loads fast, even on a weak connection.

---

## Good to know

- **Supabase free plan:** a project is paused after **7 days with no activity at all**. Normal shop visits count as activity. If it ever pauses, log in to supabase.com and click **Restore** (it's free).
- **Photos:** the free 1 GB holds thousands of product photos, because each one is shrunk to around 100–200 KB on upload.
- **Updating the site:** after changing any file, increase `VERSION` in `sw.js` (e.g. `fl-v2`) so installed apps pick up the change.
- **Want it on the Google Play Store later?** Use pwabuilder.com to package this same site (Google charges a one-time $25 developer fee). The Apple App Store costs $99 a year, so the home-screen install is the free option on iPhone.

## Project structure

```
index.html              Customer shop (single-page app)
admin.html              Owner dashboard
css/styles.css          Shop design (brand red, Playfair Display + DM Sans)
css/admin.css           Dashboard design
js/config.js            ← Edit: Supabase keys, WhatsApp, socials
js/app.js               Shop pages, cart, checkout, Paystack popup
js/admin.js             Dashboard: products, photos, orders, settings
js/api.js               Talks to Supabase (falls back to demo data)
js/store.js             Bag / wishlist saved on the device
js/ui.js                Shared helpers, icons, placeholder images
js/demo-data.js         Sample products for demo mode
sw.js, manifest.webmanifest   Makes it an installable app
assets/                 Logo and app icons
fonts/                  Self-hosted fonts (fast + works offline)
supabase/schema.sql     Database tables, security rules, photo storage
supabase/functions/paystack/index.ts   Secure checkout + payment verification
```

## Security, in short

- Prices are **re-calculated on the server** from the database. A customer can't change a price in their browser and pay less.
- Payments are **verified with Paystack** using the secret key, which lives only in Supabase.
- Only users listed in the `admins` table can change products, orders or settings (enforced by database rules).
- Customers can only look up their own order, and only with the reference **and** the phone number they used.
