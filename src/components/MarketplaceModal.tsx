import React, { useEffect, useMemo, useState } from 'react';
import { X, ShoppingCart, Plus, Minus, Trash2, Package, CreditCard, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchProducts,
  loadCart,
  saveCart,
  clearCart,
  cartTotal,
  cartCount,
  makeOrderCode,
  createOrder,
  updateOrderStatus,
  type Product,
  type CartItem,
} from '../services/marketplaceService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, options?: any) => void;
    };
  }
}

const MIDTRANS_CLIENT_KEY =
  (import.meta as any).env?.VITE_MIDTRANS_CLIENT_KEY ||
  (import.meta as any).env?.MIDTRANS_CLIENT_KEY ||
  '';

const loadSnapScript = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (window.snap) return resolve();
    const existing = document.getElementById('midtrans-snap') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Midtrans Snap')));
      return;
    }
    const script = document.createElement('script');
    script.id = 'midtrans-snap';
    script.src = 'https://app.sandbox.midtrans.com/snap/snap.js';
    script.setAttribute('data-client-key', MIDTRANS_CLIENT_KEY);
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Midtrans Snap. Periksa koneksi / client key.'));
    document.head.appendChild(script);
  });
};

const formatRp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

export const MarketplaceModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { profile, user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [tab, setTab] = useState<'produk' | 'keranjang'>('produk');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [receipt, setReceipt] = useState<{
    orderCode: string;
    customerName: string;
    status: 'paid' | 'pending' | 'failed';
    total: number;
    items: CartItem[];
    createdAt: string;
    paymentMethod: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    fetchProducts().then(setProducts).finally(() => setLoading(false));
  }, [isOpen]);

  useEffect(() => {
    if (!customerName) {
      const fallback = profile?.full_name || profile?.username || user?.email?.split('@')[0] || '';
      if (fallback) setCustomerName(fallback);
    }
  }, [profile, user, customerName]);

  useEffect(() => { saveCart(cart); }, [cart]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as Product | undefined;
      if (!detail) return;
      setCart((prev) => {
        const found = prev.find((x) => x.product.id === detail.id || x.product.slug === detail.slug);
        if (found) return prev.map((x) => (x.product.id === detail.id || x.product.slug === detail.slug ? { ...x, qty: x.qty + 1 } : x));
        return [...prev, { product: detail, qty: 1 }];
      });
      setMsg({ type: 'ok', text: `${detail.name} ditambahkan ke keranjang.` });
      setTab('keranjang');
    };
    window.addEventListener('umbrella:add-to-cart', handler as EventListener);
    return () => window.removeEventListener('umbrella:add-to-cart', handler as EventListener);
  }, []);

  const total = useMemo(() => cartTotal(cart), [cart]);
  const count = useMemo(() => cartCount(cart), [cart]);

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const found = prev.find((x) => x.product.id === p.id || x.product.slug === p.slug);
      if (found) return prev.map((x) => (x.product.id === p.id || x.product.slug === p.slug ? { ...x, qty: x.qty + 1 } : x));
      return [...prev, { product: p, qty: 1 }];
    });
    setMsg({ type: 'ok', text: `${p.name} ditambahkan ke keranjang.` });
  };

  const changeQty = (id: string, delta: number) => {
    setCart((prev) => prev.map((x) => x.product.id === id ? { ...x, qty: Math.max(1, x.qty + delta) } : x));
  };
  const removeItem = (id: string) => setCart((prev) => prev.filter((x) => x.product.id !== id));

  const handleCheckout = async () => {
    setMsg(null);
    if (cart.length === 0) { setMsg({ type: 'err', text: 'Keranjang masih kosong.' }); return; }
    if (!MIDTRANS_CLIENT_KEY) {
      setMsg({ type: 'err', text: 'MIDTRANS_CLIENT_KEY belum diisi di .env. Lihat panduan setup Midtrans.' });
      return;
    }
    setPaying(true);
    const orderCode = makeOrderCode();
    const username = profile?.username || user?.email?.split('@')[0] || null;
    try {
      const res = await fetch('/api/midtrans-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode,
          totalAmount: total,
          customerName: customerName || username || 'Pasien RS Umbrella',
          items: cart.map((it) => ({
            id: it.product.slug || it.product.id,
            name: it.product.name.substring(0, 50),
            price: it.product.price,
            quantity: it.qty,
          })),
        }),
      });
      const raw = await res.text();
      let data: any = null;
      try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
      if (!res.ok || !data?.token) {
        const hint = !data ? ' (Server API tidak merespons JSON. Pastikan server.js berjalan & sudah direstart.)' : '';
        throw new Error((data?.error || 'Gagal membuat transaksi Midtrans.') + hint);
      }

      await createOrder({
        order_code: orderCode,
        username,
        customer_name: customerName || username || null,
        total_amount: total,
        items: cart,
        midtrans_token: data.token,
        midtrans_redirect_url: data.redirect_url || null,
      });

      await loadSnapScript();
      const snapshot = [...cart];
      const receiptBase = {
        orderCode,
        customerName: customerName || username || 'Pasien RS Umbrella',
        total,
        items: snapshot,
        createdAt: new Date().toLocaleString('id-ID'),
        paymentMethod: 'Midtrans Snap (Sandbox)',
      };

      window.snap?.pay(data.token, {
        onSuccess: async (result: any) => {
          await updateOrderStatus(orderCode, 'paid', result?.transaction_status || 'settlement');
          setReceipt({ ...receiptBase, status: 'paid' });
          setMsg(null);
          setCart([]);
          clearCart();
          setPaying(false);
        },
        onPending: async (result: any) => {
          await updateOrderStatus(orderCode, 'pending', result?.transaction_status || 'pending');
          setReceipt({ ...receiptBase, status: 'pending' });
          setMsg(null);
          setPaying(false);
        },
        onError: async (result: any) => {
          await updateOrderStatus(orderCode, 'failed', result?.transaction_status || 'error');
          setReceipt({ ...receiptBase, status: 'failed' });
          setMsg(null);
          setPaying(false);
        },
        onClose: () => {
          setMsg({ type: 'err', text: `Popup pembayaran ditutup. Order ${orderCode} masih pending.` });
          setPaying(false);
        },
      });
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Checkout gagal.' });
      setPaying(false);
    }
  };

  const handlePrintReceipt = () => {
    if (!receipt) return;
    const rows = receipt.items.map((it) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${it.product.name}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">${it.qty}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatRp(it.product.price)}</td>
        <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">${formatRp(it.product.price * it.qty)}</td>
      </tr>`).join('');
    const statusLabel = receipt.status === 'paid' ? 'Lunas' : receipt.status === 'pending' ? 'Menunggu Pembayaran' : 'Gagal';
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Struk ${receipt.orderCode}</title>
  <style>
    body { font-family: Arial, sans-serif; color:#0f172a; margin:24px; }
    .wrap { max-width:760px; margin:0 auto; }
    h1 { margin:0; font-size:24px; }
    .muted { color:#64748b; font-size:12px; }
    .meta { margin:16px 0; display:grid; grid-template-columns:1fr 1fr; gap:8px 16px; font-size:14px; }
    table { width:100%; border-collapse:collapse; margin-top:16px; font-size:14px; }
    th { text-align:left; padding:8px; border-bottom:2px solid #cbd5e1; background:#f8fafc; }
    .total { margin-top:16px; text-align:right; font-size:18px; font-weight:700; }
    .footer { margin-top:24px; font-size:12px; color:#64748b; }
    @media print { body { margin:0; } }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>RS Umbrella - Struk Pembelian Obat</h1>
    <p class="muted">Struk simulasi (Midtrans Sandbox)</p>
    <div class="meta">
      <div><strong>Kode Order:</strong> ${receipt.orderCode}</div>
      <div><strong>Tanggal:</strong> ${receipt.createdAt}</div>
      <div><strong>Nama Pemesan:</strong> ${receipt.customerName}</div>
      <div><strong>Metode:</strong> ${receipt.paymentMethod}</div>
      <div><strong>Status:</strong> ${statusLabel}</div>
    </div>
    <table>
      <thead><tr><th>Produk</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Harga</th><th style="text-align:right;">Subtotal</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="total">Total: ${formatRp(receipt.total)}</div>
    <p class="footer">Dokumen ini dihasilkan oleh sistem RS Umbrella. Untuk pembayaran nyata, status diverifikasi oleh sistem pembayaran.</p>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) {
      alert('Popup diblokir browser. Izinkan popup untuk mencetak struk.');
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-6xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center">
              <Package className="w-5 h-5 text-[#E11D48]" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#0F172A]">Marketplace Obat RS Umbrella</h2>
              <p className="text-sm text-slate-500 mt-0.5">Belanja obat & kebutuhan kesehatan, bayar via Midtrans Sandbox</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-4 h-4" /></button>
        </div>

        <div className="px-6 pt-4 flex items-center gap-3 flex-wrap">
          <div className="flex bg-slate-100 rounded-2xl p-1">
            <button onClick={() => setTab('produk')} className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === 'produk' ? 'bg-white text-[#E11D48] shadow-sm' : 'text-slate-600'}`}>Produk</button>
            <button onClick={() => setTab('keranjang')} className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === 'keranjang' ? 'bg-white text-[#E11D48] shadow-sm' : 'text-slate-600'}`}>
              Keranjang {count > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[10px]">{count}</span>}
            </button>
          </div>
          <div className="ml-auto text-sm text-slate-600">Total: <span className="font-extrabold text-[#0F172A]">{formatRp(total)}</span></div>
        </div>

        {msg && (
          <div className={`mx-6 mt-4 p-3 rounded-xl text-sm flex items-start gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 border border-emerald-200 text-emerald-700' : 'bg-rose-50 border border-rose-200 text-rose-700'}`}>
            {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertCircle className="w-4 h-4 mt-0.5" />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="px-6 py-5 overflow-y-auto">
          {receipt ? (
            <div className="max-w-2xl mx-auto">
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className={`px-6 py-5 border-b ${receipt.status === 'paid' ? 'bg-emerald-50 border-emerald-100' : receipt.status === 'pending' ? 'bg-amber-50 border-amber-100' : 'bg-rose-50 border-rose-100'}`}>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Struk Pembelian Obat</p>
                  <h3 className="text-2xl font-extrabold text-[#0F172A] mt-1">
                    {receipt.status === 'paid' ? 'Pembayaran Berhasil' : receipt.status === 'pending' ? 'Pembayaran Pending' : 'Pembayaran Gagal'}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">Simpan kode order Anda untuk referensi.</p>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><p className="text-slate-500">Kode Order</p><p className="font-bold text-[#0F172A]">{receipt.orderCode}</p></div>
                    <div><p className="text-slate-500">Tanggal</p><p className="font-semibold text-[#0F172A]">{receipt.createdAt}</p></div>
                    <div><p className="text-slate-500">Nama Pemesan</p><p className="font-semibold text-[#0F172A]">{receipt.customerName}</p></div>
                    <div><p className="text-slate-500">Metode</p><p className="font-semibold text-[#0F172A]">{receipt.paymentMethod}</p></div>
                    <div><p className="text-slate-500">Status</p>
                      <p className={`font-bold ${receipt.status === 'paid' ? 'text-emerald-600' : receipt.status === 'pending' ? 'text-amber-600' : 'text-rose-600'}`}>
                        {receipt.status === 'paid' ? 'Lunas' : receipt.status === 'pending' ? 'Menunggu Pembayaran' : 'Gagal'}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-4">
                    <p className="text-sm font-bold text-[#0F172A] mb-3">Detail Item</p>
                    <div className="space-y-2">
                      {receipt.items.map((it) => (
                        <div key={it.product.id} className="flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F172A] truncate">{it.product.name}</p>
                            <p className="text-xs text-slate-500">{it.qty} x {formatRp(it.product.price)}</p>
                          </div>
                          <p className="font-semibold text-[#0F172A] whitespace-nowrap">{formatRp(it.product.price * it.qty)}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-4 flex items-center justify-between">
                    <span className="text-base font-bold text-[#0F172A]">Total</span>
                    <span className="text-xl font-extrabold text-[#E11D48]">{formatRp(receipt.total)}</span>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Ini adalah struk simulasi (Midtrans Sandbox). Untuk pembelian nyata, pembayaran akan diverifikasi oleh sistem.
                  </p>

                  <div className="flex justify-end gap-2 pt-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handlePrintReceipt}
                      className="px-4 py-2.5 rounded-xl border border-[#E11D48] text-[#E11D48] font-semibold text-sm hover:bg-rose-50"
                    >
                      Cetak Struk (PDF)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setReceipt(null); setTab('produk'); }}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50"
                    >
                      Belanja Lagi
                    </button>
                    <button
                      type="button"
                      onClick={() => { setReceipt(null); onClose(); }}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-slate-500 text-sm">Memuat produk...</div>
          ) : tab === 'produk' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {products.map((p) => (
                <div key={p.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-400"><Package className="w-8 h-8" /></div>}
                  </div>
                  <div className="p-4 flex flex-col gap-2 flex-1">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-rose-600">{p.category}</p>
                      <h3 className="font-extrabold text-[#0F172A] mt-1 leading-snug">{p.name}</h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
                    </div>
                    <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-[#0F172A]">{formatRp(p.price)}</p>
                        <p className="text-[11px] text-slate-500">Stok: {p.stock}</p>
                      </div>
                      <button onClick={() => addToCart(p)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold">
                        <ShoppingCart className="w-3.5 h-3.5" /> Tambah
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-3">
                {cart.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-sm border border-dashed border-slate-200 rounded-2xl">Keranjang kosong. Tambahkan obat dari tab Produk.</div>
                ) : cart.map((it) => (
                  <div key={it.product.id} className="p-4 rounded-2xl border border-slate-200 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden flex-shrink-0">
                      {it.product.image_url ? <img src={it.product.image_url} alt={it.product.name} className="w-full h-full object-cover" /> : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[#0F172A] truncate">{it.product.name}</p>
                      <p className="text-xs text-slate-500">{formatRp(it.product.price)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => changeQty(it.product.id, -1)} className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="w-6 text-center text-sm font-bold">{it.qty}</span>
                      <button onClick={() => changeQty(it.product.id, 1)} className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                    <div className="w-24 text-right font-bold text-[#0F172A] text-sm">{formatRp(it.product.price * it.qty)}</div>
                    <button onClick={() => removeItem(it.product.id)} className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 h-fit space-y-4">
                <h3 className="font-extrabold text-[#0F172A]">Checkout</h3>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Nama Pemesan</label>
                  <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full p-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#E11D48] text-sm" placeholder="Nama pasien / pemesan" />
                </div>
                <div className="text-sm text-slate-600 space-y-1">
                  <div className="flex justify-between"><span>Jumlah item</span><span className="font-semibold">{count}</span></div>
                  <div className="flex justify-between"><span>Metode</span><span className="font-semibold">Midtrans Sandbox</span></div>
                  <div className="flex justify-between text-base pt-2 border-t border-slate-200"><span className="font-bold text-[#0F172A]">Total</span><span className="font-extrabold text-[#E11D48]">{formatRp(total)}</span></div>
                </div>
                <button onClick={handleCheckout} disabled={paying || cart.length === 0} className="w-full py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-bold text-sm disabled:opacity-60 flex items-center justify-center gap-2">
                  {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                  {paying ? 'Memproses...' : 'Bayar dengan Midtrans'}
                </button>
                <p className="text-[11px] text-slate-500 leading-relaxed">Simulasi pembayaran menggunakan Midtrans Sandbox. Jangan gunakan data kartu asli.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
