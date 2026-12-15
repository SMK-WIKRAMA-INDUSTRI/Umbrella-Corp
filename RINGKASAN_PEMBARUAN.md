# Ringkasan Pembaruan Proyek RS Umbrella

Dokumen ini merangkum pembaruan yang dikerjakan pada sesi pengembangan ini (oleh AI assistant + arahan/konfirmasi Anda).

## 1. Fitur Upload Surat Rujukan (Chat Playground + Rekam Medis)

### Yang dikerjakan
- Menambahkan alur upload dokumen PDF/teks sebagai **Surat Rujukan** dari tombol lampiran di chat.
- Dokumen yang diunggah dibaca (PDF/text extraction), disimpan sebagai konteks chat, lalu diparse menjadi data surat rujukan.
- Menambahkan tab **Surat Rujukan** di modal **Rekam Medis Digital**.
- Menambahkan tombol **Hapus** surat rujukan (dengan konfirmasi) agar user bisa mengganti rujukan.

### Perilaku
- Jika belum upload: tab menampilkan **"Rujukan belum tersedia"**.
- Jika sudah upload: data rujukan tampil (nomor rujukan, tanggal, faskes perujuk, dokter perujuk, data pasien, diagnosa, poli tujuan, alasan rujukan, catatan, dan teks hasil pembacaan dokumen).
- Data surat rujukan disimpan di **`localStorage`** browser (key: `rsu_referral_letter`).

### File terkait
- `src/services/referralLetterService.ts` (baru)
- `src/App.tsx`
- `src/components/ChatPlayground.tsx`
- `src/components/PlaygroundHeader.tsx`
- `src/components/MedicalRecordsModal.tsx`

### Format PDF Surat Rujukan (disarankan)
Gunakan label per baris agar mudah diparse:
- `Nomor Rujukan:`
- `Tanggal Rujukan:`
- `Faskes Perujuk:`
- `Dokter Perujuk:`
- `Nama Pasien:`
- `NIK:`
- `Tanggal Lahir:`
- `Jenis Kelamin:`
- `Alamat:`
- `No. BPJS:`
- `Poli Tujuan:`
- `Dokter Tujuan:`
- `Diagnosa:`
- `Alasan Rujukan:`
- `Catatan:`

---

## 2. Login 2 Role (Admin & User Biasa)

### Yang dikerjakan
- Menambahkan dukungan role pada autentikasi/profil.
- Role default user baru: **`user`**.
- Role admin ditampilkan sebagai badge **Admin** di header.
- Admin ditetapkan manual lewat database (bukan self-register).

### File terkait
- `src/contexts/AuthContext.tsx`
- `src/components/PlaygroundHeader.tsx`
- `supabase/schema.sql` (tambah kolom `role` pada tabel `users`)

### SQL set admin (contoh)
```sql
update public.users
set role = 'admin'
where username = 'nama_admin';
```

---

## 3. Marketplace Obat + Keranjang + Checkout

### Yang dikerjakan
- Menambahkan modal **Marketplace Obat**.
- User bisa melihat produk obat, menambah ke keranjang, ubah jumlah, hapus item.
- Menambahkan checkout dengan nama pemesan dan total harga.
- Keranjang disimpan di **`localStorage`** (`rsu_cart`).
- Produk bisa diambil dari Supabase (`products`) dengan fallback katalog default di frontend.

### File terkait
- `src/services/marketplaceService.ts` (baru)
- `src/components/MarketplaceModal.tsx` (baru)
- `src/components/PlaygroundHeader.tsx`

### Tabel database marketplace (Supabase)
- `products`
- `cart_items`
- `orders`
- `order_items`

(SQL ada di `supabase/schema.sql`)

---

## 4. Integrasi Midtrans Sandbox (Simulasi Pembayaran)

### Yang dikerjakan
- Menambahkan endpoint pembuatan Snap token Midtrans:
  - `api/midtrans-token.js` (Vercel serverless)
  - handler `/api/midtrans-token` di `server.js` (backend lokal)
- Frontend checkout memanggil `/api/midtrans-token`, memuat Snap.js sandbox, lalu membuka popup pembayaran `snap.pay(...)`.
- Status order diupdate (pending/paid/failed) ke Supabase (jika tabel tersedia).

### File terkait
- `api/midtrans-token.js` (baru)
- `server.js`
- `src/components/MarketplaceModal.tsx`
- `.env.example`

### Environment variable yang diperlukan
```env
# Frontend (Vite)
VITE_MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxxxxxx

# Backend only (JANGAN pakai VITE_)
MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxxxxxxxxxx
MIDTRANS_IS_PRODUCTION=false
```

### Catatan setup
- `MIDTRANS_SERVER_KEY` hanya untuk server (`.env` server / Vercel env), jangan diekspos ke frontend.
- Setelah ubah `.env`, restart `npm run dev` dan/atau `node server.js`.

---

## 5. Rekomendasi Obat di Chatbot (Teks + Card) dan Voice

### Yang dikerjakan
- Menambahkan engine rekomendasi obat berbasis gejala (rule-based) dari teks keluhan user/jawaban AI.
- Saat user konsultasi gejala (mis. demam, batuk, maag, diare, alergi), jawaban AI diperkaya dengan rekomendasi obat.
- Rekomendasi tampil sebagai **card produk obat** di bubble chat (nama, kategori, harga, deskripsi, tombol tambah keranjang).
- Tombol **Tambah ke Keranjang** dari card chat membuka Marketplace dan menambahkan item ke keranjang.
- Teks rekomendasi ikut tersimpan dalam pesan, sehingga mode **voice/TTS** juga ikut membacakan rekomendasi.
- Prompt AI diperbarui agar boleh memberi rekomendasi OTC edukatif (bukan diagnosis/dosis obat keras) dengan disclaimer.

### File terkait
- `src/services/marketplaceService.ts` (fungsi rekomendasi)
- `src/App.tsx` (inject rekomendasi ke jawaban AI)
- `src/components/ChatPlayground.tsx` (render card rekomendasi + parsing marker)
- `src/data/hospitalAssistantPrompt.json` (penyesuaian safety prompt)

### Catatan
- Rekomendasi saat ini bersifat **rule-based + panduan prompt AI** (bukan training model ML custom).

---

## 6. Struk Pembelian + Cetak PDF

### Yang dikerjakan
- Menambahkan tampilan **struk pembelian** setelah checkout/transaksi (paid/pending/failed).
- Struk menampilkan kode order, tanggal, nama pemesan, metode, status, detail item, dan total.
- Modal **tidak auto-close**; user menutup manual.
- Menambahkan tombol **Cetak Struk (PDF)** (membuka halaman print-friendly dan dialog print; bisa "Save as PDF").

### File terkait
- `src/components/MarketplaceModal.tsx`

---

## 7. Perbaikan Error / Setup yang Ditemukan Saat Pengujian

### Masalah yang ditemukan
- Error JSON parse (`Unexpected token '<', "<!doctype"...`) saat API tidak mengembalikan JSON (umumnya karena backend route belum aktif / server belum restart).
- Error load Midtrans Snap karena CSP memblokir script.
- Error Supabase 404 untuk `products` / `orders` karena tabel belum dibuat di Supabase.

### Perbaikan yang dilakukan
- Menambahkan penanganan respons non-JSON pada checkout Midtrans agar pesan error lebih jelas.
- Mengupdate CSP untuk mengizinkan domain Midtrans Snap:
  - `index.html` (CSP meta tag)
  - `server.js` (CSP header)
- Menyediakan SQL migration/seed marketplace + role di `supabase/schema.sql`.

### Yang perlu dipastikan saat menjalankan lokal
1. Jalankan frontend: `npm run dev`
2. Jalankan backend lokal: `node server.js` (port 5000, sesuai proxy Vite)
3. Pastikan `.env` berisi key Supabase + Midtrans
4. Jalankan SQL Supabase (`supabase/schema.sql` / blok pembaruan marketplace)
5. Restart server/dev setelah perubahan env atau server code

---

## 8. Daftar File Utama yang Berubah / Ditambah

### File baru
- `src/services/referralLetterService.ts`
- `src/services/marketplaceService.ts`
- `src/components/MarketplaceModal.tsx`
- `api/midtrans-token.js`
- `RINGKASAN_PEMBARUAN.md`

### File diubah
- `src/App.tsx`
- `src/components/ChatPlayground.tsx`
- `src/components/PlaygroundHeader.tsx`
- `src/components/MedicalRecordsModal.tsx`
- `src/contexts/AuthContext.tsx`
- `src/data/hospitalAssistantPrompt.json`
- `server.js`
- `index.html`
- `.env.example`
- `supabase/schema.sql`

---

## 9. Checklist Setup (untuk Anda)

- [ ] Jalankan SQL update di Supabase (role + tabel marketplace + seed produk)
- [ ] Set 1 akun admin via SQL (`update public.users set role='admin' ...`)
- [ ] Isi `VITE_MIDTRANS_CLIENT_KEY` di `.env`
- [ ] Isi `MIDTRANS_SERVER_KEY` di `.env` (server)
- [ ] Restart `npm run dev` dan `node server.js`
- [ ] Test upload surat rujukan + tampil di tab Rekam Medis
- [ ] Test chat gejala → muncul rekomendasi obat + card
- [ ] Test tambah ke keranjang dari chat
- [ ] Test checkout Midtrans Sandbox
- [ ] Test cetak struk (Save as PDF)

---

## 10. Saran Lanjutan (Opsional)
- Tambah panel admin untuk CRUD produk & lihat order.
- Pindahkan cart/order sepenuhnya ke Supabase per user (sinkron antar device).
- Tambah webhook Midtrans untuk verifikasi status pembayaran server-side (lebih aman/akurat).
- Simpan surat rujukan ke Supabase per akun (bukan hanya localStorage).
