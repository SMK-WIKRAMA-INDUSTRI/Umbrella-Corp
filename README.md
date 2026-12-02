# PT Umbrella Corp - Umbrella Healthcare Portal & AI Assistant

### List Fitur & Kontributor:
- **Front End:** Dimas Iqbal
- **Backend Security & Architecture:** Ihsan
- **Fix Copas Output & UI Polish:** Dyza
- **Respon AI & Text-to-Speech:** Prasgos, Hifzhi

---

## 🛡️ Arsitektur Keamanan & Performa (Backend Security by Ihsan)
Proyek ini telah diperkuat dengan arsitektur berstandar industri:
1. **Zero Client-Side Secret Leakage:** Kunci API OpenRouter disimpan dan digunakan hanya di server (`server.js`). Peramban klien tidak menerima kredensial rahasia.
2. **Sliding Window Rate Limiter:** Pembatasan 20 request/menit per IP untuk mencegah *Denial of Service* dan *Denial of Wallet* (pengurasan saldo API oleh bot).
3. **OpenRouter chat responses:** Setiap jawaban chat diproses melalui OpenRouter dengan model yang dipilih dan basis pengetahuan terstruktur di `src/data/hospitalAssistantPrompt.json`. Angka operasional pada dataset bukan data live; asisten tidak boleh mengarang informasi yang tidak tercantum.
4. **Optimasi Aset WebP:** Seluruh aset gambar dikonversi ke WebP, memangkas ukuran dari 1,7 MB menjadi 114 KB (efisiensi transfer data >93%).
5. **Memory-Safe Animations:** Mengendalikan event kursor AnimeJS dengan mekanisme *throttle* untuk mencegah lonjakan CPU dan *memory leak*.

---

## 🚀 Cara Menjalankan Proyek

### 1. Salin Pengaturan Lingkungan
Salin file `.env.example` menjadi `.env` (di PowerShell gunakan `Copy-Item .env.example .env`):
```bash
Copy-Item .env.example .env
```
Isi `OPENROUTER_API_KEY` di file `.env` dengan API key OpenRouter. Kunci disimpan di server dan tidak boleh diberi prefix `VITE_`:
```env
PORT=5000
OPENROUTER_API_KEY=your_openrouter_api_key_here
OPENROUTER_MODEL=deepseek/deepseek-chat
```
Setelah mengisi key, mulai ulang server agar konfigurasi terbaca.

### 2. Mode Pengembangan (Development)
Jalankan backend proxy dan frontend dev server secara bersamaan:

**Terminal 1 (Backend Server):**
```bash
npm run server
```
*Server aktif di `http://localhost:5000`*

**Terminal 2 (Frontend Vite):**
```bash
npm run dev
```
*Aplikasi web aktif di `http://localhost:3000` (terhubung otomatis ke proxy backend)*

### 3. Mode Produksi (Single Command Fullstack)
Build frontend statis dan jalankan server produksi terpadu:
```bash
npm run build
npm start
```
*Aplikasi siap di-publish dan diakses di `http://localhost:5000`*
