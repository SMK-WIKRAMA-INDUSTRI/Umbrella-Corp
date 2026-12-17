import { supabase, isSupabaseConfigured } from '../lib/supabase';

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  image_url: string;
  is_active: boolean;
}

export interface CartItem {
  product: Product;
  qty: number;
}

export interface OrderRecord {
  id?: string;
  order_code: string;
  username: string | null;
  customer_name: string | null;
  total_amount: number;
  status: 'pending' | 'paid' | 'failed' | 'expired';
  payment_method: string;
  midtrans_token?: string | null;
  midtrans_redirect_url?: string | null;
}

export const DEFAULT_PRODUCTS: Product[] = [
  { id: 'p-paracetamol', name: 'Paracetamol 500mg', slug: 'paracetamol-500mg', category: 'Demam & Nyeri', description: 'Meredakan demam dan nyeri ringan-sedang.', price: 15000, stock: 100, image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-ibuprofen', name: 'Ibuprofen 400mg', slug: 'ibuprofen-400mg', category: 'Demam & Nyeri', description: 'Antiinflamasi untuk nyeri, demam, dan peradangan.', price: 28000, stock: 80, image_url: 'https://images.unsplash.com/photo-1550572017-edd951aa8f72?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-oralit', name: 'Oralit Sachet', slug: 'oralit-sachet', category: 'Pencernaan', description: 'Mengganti cairan dan elektrolit saat diare/dehidrasi.', price: 5000, stock: 200, image_url: 'https://images.unsplash.com/photo-1626716493137-b67fe9501e76?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-antasida', name: 'Antasida DOEN', slug: 'antasida-doen', category: 'Pencernaan', description: 'Meredakan maag, nyeri ulu hati, dan kembung.', price: 12000, stock: 120, image_url: 'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-obh', name: 'OBH Batuk Sirup', slug: 'obh-batuk-sirup', category: 'Batuk & Flu', description: 'Meredakan batuk berdahak dan melegakan tenggorokan.', price: 25000, stock: 90, image_url: 'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b2?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-vitc', name: 'Vitamin C 500mg', slug: 'vitamin-c-500mg', category: 'Vitamin & Imun', description: 'Membantu menjaga daya tahan tubuh.', price: 30000, stock: 150, image_url: 'https://images.unsplash.com/photo-1512069772995-ec65ed45afd6?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-cetirizine', name: 'Cetirizine 10mg', slug: 'cetirizine-10mg', category: 'Alergi', description: 'Meredakan gejala alergi seperti gatal, bersin, dan pilek alergi.', price: 18000, stock: 100, image_url: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=600&q=60', is_active: true },
  { id: 'p-salep', name: 'Salep Antiseptik', slug: 'salep-antiseptik', category: 'Luka & Kulit', description: 'Mencegah infeksi pada luka ringan.', price: 20000, stock: 70, image_url: 'https://images.unsplash.com/photo-1563213126-a4273aed2016?auto=format&fit=crop&w=600&q=60', is_active: true },
];

export const fetchProducts = async (): Promise<Product[]> => {
  if (!isSupabaseConfigured) return DEFAULT_PRODUCTS;
  try {
    const { data, error } = await supabase
      .from('products')
      .select('id,name,slug,category,description,price,stock,image_url,is_active')
      .eq('is_active', true)
      .order('created_at', { ascending: true });
    if (error || !data || data.length === 0) return DEFAULT_PRODUCTS;
    return data.map((p: any) => ({
      id: String(p.id),
      name: p.name ?? '',
      slug: p.slug ?? '',
      category: p.category ?? 'Umum',
      description: p.description ?? '',
      price: Number(p.price ?? 0),
      stock: Number(p.stock ?? 0),
      image_url: p.image_url ?? '',
      is_active: Boolean(p.is_active),
    }));
  } catch {
    return DEFAULT_PRODUCTS;
  }
};

const CART_KEY = 'rsu_cart';

export const loadCart = (): CartItem[] => {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
};

export const saveCart = (items: CartItem[]) => {
  try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch {}
};

export const clearCart = () => {
  try { localStorage.removeItem(CART_KEY); } catch {}
};

export const cartTotal = (items: CartItem[]) => items.reduce((sum, it) => sum + it.product.price * it.qty, 0);
export const cartCount = (items: CartItem[]) => items.reduce((sum, it) => sum + it.qty, 0);

export const makeOrderCode = () => `ORD-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;

export const createOrder = async (payload: {
  order_code: string;
  username: string | null;
  customer_name: string | null;
  total_amount: number;
  items: CartItem[];
  midtrans_token?: string | null;
  midtrans_redirect_url?: string | null;
}): Promise<{ error: string | null }> => {
  if (!isSupabaseConfigured) return { error: null }; // local-only fallback
  try {
    const { data, error } = await supabase
      .from('orders')
      .insert({
        order_code: payload.order_code,
        username: payload.username,
        customer_name: payload.customer_name,
        total_amount: payload.total_amount,
        status: 'pending',
        payment_method: 'midtrans_snap',
        midtrans_token: payload.midtrans_token || null,
        midtrans_redirect_url: payload.midtrans_redirect_url || null,
      })
      .select('id')
      .single();
    if (error) return { error: error.message };
    const orderId = data?.id;
    if (orderId) {
      const rows = payload.items.map((it) => ({
        order_id: orderId,
        product_id: it.product.id.startsWith('p-') ? null : it.product.id,
        product_name: it.product.name,
        price: it.product.price,
        qty: it.qty,
        subtotal: it.product.price * it.qty,
      }));
      const { error: itemErr } = await supabase.from('order_items').insert(rows);
      if (itemErr) return { error: itemErr.message };
    }
    return { error: null };
  } catch (e: any) {
    return { error: e?.message || 'Gagal membuat order.' };
  }
};

export const updateOrderStatus = async (orderCode: string, status: OrderRecord['status'], midtransStatus?: string) => {
  if (!isSupabaseConfigured) return;
  try {
    await supabase.from('orders').update({
      status,
      midtrans_transaction_status: midtransStatus || status,
      updated_at: new Date().toISOString(),
    }).eq('order_code', orderCode);
  } catch {}
};

// Recommendation engine (rule-based) for chat
export type SymptomKey = 'demam' | 'nyeri' | 'batuk' | 'flu' | 'maag' | 'diare' | 'alergi' | 'luka' | 'vitamin';

const SYMPTOM_RULES: Array<{ key: SymptomKey; patterns: RegExp[]; productSlugs: string[]; note: string }> = [
  { key: 'demam', patterns: [/demam|panas|meriang/i], productSlugs: ['paracetamol-500mg', 'vitamin-c-500mg'], note: 'Untuk demam/meriang, paracetamol dapat membantu menurunkan panas. Vitamin C untuk dukung daya tahan tubuh.' },
  { key: 'nyeri', patterns: [/nyeri|sakit kepala|pusing|pegal|ngilu/i], productSlugs: ['paracetamol-500mg', 'ibuprofen-400mg'], note: 'Untuk nyeri ringan-sedang, paracetamol/ibuprofen bisa dipertimbangkan sesuai kondisi.' },
  { key: 'batuk', patterns: [/batuk|batuk berdahak|tenggorokan/i], productSlugs: ['obh-batuk-sirup', 'vitamin-c-500mg'], note: 'Untuk batuk, OBH dapat membantu meredakan batuk. Perbanyak minum air hangat.' },
  { key: 'flu', patterns: [/flu|pilek|hidung tersumbat|bersin/i], productSlugs: ['cetirizine-10mg', 'vitamin-c-500mg', 'paracetamol-500mg'], note: 'Untuk flu/pilek, cetirizine dapat membantu gejala alergi/pilek. Vitamin C untuk daya tahan tubuh.' },
  { key: 'maag', patterns: [/maag|asam lambung|nyeri ulu hati|perut perih|kembung|sakit perut|perut sakit|mules|melilit|begah|mual|muntah/i], productSlugs: ['antasida-doen', 'oralit-sachet'], note: 'Untuk keluhan sakit perut/maag ringan, antasida dapat membantu menetralkan asam lambung. Jika disertai mual/muntah atau diare, oralit membantu mencegah dehidrasi.' },
  { key: 'diare', patterns: [/diare|mencret|dehidrasi|bab cair/i], productSlugs: ['oralit-sachet', 'antasida-doen'], note: 'Untuk diare, oralit penting untuk mencegah dehidrasi. Minum cukup cairan.' },
  { key: 'alergi', patterns: [/alergi|gatal|biduran|kaligata/i], productSlugs: ['cetirizine-10mg', 'salep-antiseptik'], note: 'Untuk alergi/gatal, cetirizine dapat membantu meredakan reaksi alergi.' },
  { key: 'luka', patterns: [/luka|gores|lecet|infeksi ringan/i], productSlugs: ['salep-antiseptik'], note: 'Untuk luka ringan, bersihkan luka lalu gunakan salep antiseptik.' },
  { key: 'vitamin', patterns: [/daya tahan|vitamin|lemas|imun/i], productSlugs: ['vitamin-c-500mg'], note: 'Untuk menjaga daya tahan tubuh, vitamin C bisa menjadi suplemen pendukung.' },
];

export interface MedicineRecommendation {
  symptoms: string[];
  note: string;
  products: Product[];
}

export const recommendMedicines = (text: string, products: Product[] = DEFAULT_PRODUCTS): MedicineRecommendation | null => {
  const t = (text || '').toLowerCase();
  if (!t) return null;
  const matched = SYMPTOM_RULES.filter((r) => r.patterns.some((p) => p.test(t)));
  if (matched.length === 0) return null;
  const slugs = Array.from(new Set(matched.flatMap((m) => m.productSlugs)));
  const recProducts = slugs
    .map((slug) => products.find((p) => p.slug === slug))
    .filter(Boolean) as Product[];
  if (recProducts.length === 0) return null;
  const symptoms = matched.map((m) => m.key);
  const note = matched.map((m) => m.note).slice(0, 2).join(' ');
  return { symptoms, note, products: recProducts.slice(0, 4) };
};

export const formatRecommendationText = (rec: MedicineRecommendation): string => {
  const names = rec.products.map((p) => `- ${p.name} (Rp ${p.price.toLocaleString('id-ID')})`).join('\n');
  return `\n\nRekomendasi obat yang mungkin sesuai:\n${names}\n\nCatatan: ${rec.note} Gunakan sesuai aturan pakai. Jika keluhan berat/berlanjut, konsultasikan ke dokter.`;
};
