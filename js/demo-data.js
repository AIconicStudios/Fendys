// Sample catalogue shown only in demo mode (before Supabase is connected).
const now = Date.now();
const day = 86400000;
const p = (i, o) => ({
  id: `demo-${i}`,
  brand: '',
  size: '',
  compare_at_price: null,
  stock: 10,
  images: [],
  featured: false,
  active: true,
  created_at: new Date(now - i * day).toISOString(),
  ...o,
});

export const DEMO_PRODUCTS = [
  p(1, { name: 'Oud Royale Eau de Parfum', category: 'Arabian Perfumes', size: '100ml', price: 450, compare_at_price: 520, featured: true,
    description: 'Rich smoky oud wrapped in saffron and rose. Long-lasting, perfect for evenings and special occasions.\n\nTop: saffron, bergamot\nHeart: Taif rose, oud\nBase: amber, musk' }),
  p(2, { name: 'Amber Noir', category: 'Arabian Perfumes', size: '100ml', price: 380, featured: true,
    description: 'Warm amber, vanilla and soft woods. A cosy signature scent that lasts all day.' }),
  p(3, { name: 'Velvet Rose Intense', category: 'Designer Perfumes', size: '90ml', price: 1250, featured: true,
    description: 'An elegant floral with velvety rose, patchouli and a hint of praline.' }),
  p(4, { name: 'Musk Al Layl', category: 'Arabian Perfumes', size: '80ml', price: 320, stock: 3,
    description: 'Clean white musk with a powdery heart. Soft, sensual and easy to wear.' }),
  p(5, { name: 'Santal Smoke', category: 'Niche Perfumes', size: '50ml', price: 1890, featured: true,
    description: 'Creamy sandalwood, cardamom and leather. A modern niche favourite.' }),
  p(6, { name: 'Citrus Bloom', category: 'Designer Perfumes', size: '100ml', price: 980, compare_at_price: 1100,
    description: 'Fresh, bright and uplifting. Bergamot, neroli and white flowers for everyday wear.' }),
  p(7, { name: 'Vitamin C Brightening Serum', category: 'Skin Care', size: '30ml', price: 220, featured: true,
    description: 'Lightweight serum for an even, glowing complexion. Use morning and night before moisturiser.' }),
  p(8, { name: 'Hydrating Face Cream', category: 'Skin Care', size: '50ml', price: 185,
    description: 'Deep hydration with hyaluronic acid and shea. Non-greasy, suitable for all skin types.' }),
  p(9, { name: 'Shea Glow Body Butter', category: 'Body Care', size: '250g', price: 150,
    description: 'Whipped shea and cocoa butter for soft, radiant skin all day.' }),
  p(10, { name: 'Cocoa Radiance Body Oil', category: 'Body Care', size: '100ml', price: 135, stock: 0,
    description: 'Silky dry oil that absorbs quickly and leaves a beautiful sheen.' }),
  p(11, { name: 'Oud & Rose Gift Set', category: 'Gift Sets', size: '2 × 50ml', price: 690, featured: true,
    description: 'Two best-sellers in a luxury gift box. A perfect present for someone special.' }),
  p(12, { name: 'Bakhoor Incense Blend', category: 'Arabian Perfumes', size: '40g', price: 120,
    description: 'Traditional incense to scent your home, clothes and hair.' }),
];

export const DEMO_SETTINGS = {
  delivery_fee: 40,
  delivery_note: 'Nationwide delivery. We will contact you on WhatsApp to confirm.',
  pickup_note: 'Pick up at Oyibi, Accra. We will WhatsApp you when your order is ready.',
  announcement: 'Nationwide delivery ✦ Pickup at Oyibi ✦ 100% authentic',
};
