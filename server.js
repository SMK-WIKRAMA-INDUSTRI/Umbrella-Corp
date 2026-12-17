/**
 * PT Umbrella Corp - Secure Healthcare AI Backend & Proxy Server
 * Author: Ihsan (Backend Security Engineer) & Architecture Purple Team
 * Description: Production-grade secure proxy with Rate Limiting, Input Sanitization,
 *              Anti-Path-Traversal, Intelligent Knowledge Caching, and Server-Side Credential Protection.
 */

import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { normalizeForIndonesianTTS } from "./normalizeForIndonesianTTS.js";
import { buildTimeContext } from "./timeContext.js";
const require = createRequire(import.meta.url);
const hospitalAssistantData = require("./src/data/hospitalAssistantPrompt.json");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HOSPITAL_ASSISTANT = hospitalAssistantData;
const HOSPITAL_ASSISTANT_PROMPT = HOSPITAL_ASSISTANT.systemPrompt.join("\n");

// 1. Zero-dependency .env loader for server-side secrets
function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf-8");
    content.split("\n").forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim();
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    });
  }
}
loadEnv();

const PORT = process.env.PORT || 5000;
const DEEPSEEK_API_KEY =
  process.env.DEEPSEEK_API_KEY ||
  process.env.VITE_DEEPSEEK_API_KEY ||
  process.env.OPENROUTER_API_KEY ||
  "";
const DEEPSEEK_MODEL =
  process.env.DEEPSEEK_MODEL ||
  process.env.VITE_DEEPSEEK_MODEL ||
  "deepseek-chat";
const OPENROUTER_API_KEY =
  process.env.OPENROUTER_API_KEY ||
  process.env.OPENROUTER_API_KEY ||
  (process.env.VITE_DEEPSEEK_API_KEY?.startsWith("sk-or-v1-")
    ? process.env.VITE_DEEPSEEK_API_KEY
    : "") ||
  "";
const OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL ||
  process.env.VITE_OPENROUTER_MODEL ||
  "deepseek/deepseek-chat";
const RAW_GEMINI_KEY =
  process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "";
const GEMINI_API_KEY =
  RAW_GEMINI_KEY &&
  !RAW_GEMINI_KEY.startsWith("sk_") &&
  !RAW_GEMINI_KEY.startsWith("sk-or-")
    ? RAW_GEMINI_KEY
    : "";
const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || "Aoede";
const DEEPGRAM_API_KEY =
  process.env.DEEPGRAM_API_KEY || process.env.VITE_DEEPGRAM_API_KEY || "";
const DEEPGRAM_TTS_MODEL = process.env.DEEPGRAM_TTS_MODEL || "flux-fitri-id";
const ALLOW_GEMINI_TTS_FALLBACK = process.env.ALLOW_GEMINI_TTS_FALLBACK === "true";

// 2. Sliding Window Rate Limiter (Protects against Denial of Service / Denial of Wallet)
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 15; // 15 requests per IP per minute
const ipRequestMap = new Map();

function isRateLimited(ip) {
  // Berikan kelonggaran kuota khusus untuk developer lokal (localhost) agar tidak terblokir saat testing
  const isLocal =
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "::ffff:127.0.0.1" ||
    ip === "unknown";
  const effectiveLimit = isLocal ? 120 : MAX_REQUESTS_PER_WINDOW;

  const now = Date.now();
  let record = ipRequestMap.get(ip);

  if (!record || now - record.startTime > RATE_LIMIT_WINDOW_MS) {
    record = { startTime: now, count: 1 };
    ipRequestMap.set(ip, record);
    return false;
  }

  record.count++;
  if (record.count > effectiveLimit) {
    return true;
  }

  return false;
}

// Cleanup stale IP records every 5 minutes to avoid memory leaks
setInterval(
  () => {
    const now = Date.now();
    for (const [ip, record] of ipRequestMap.entries()) {
      if (now - record.startTime > RATE_LIMIT_WINDOW_MS) {
        ipRequestMap.delete(ip);
      }
    }
  },
  5 * 60 * 1000,
);

const VOICE_KNOWLEDGE_COMPACT = `
FAKTA RESMI RS UMBRELLA (Umbrella Care & Advanced Diagnostic Center - PT Umbrella Corp):
- Alamat: 88 Rasuna Medical Parkway, Jakarta 12940.
- Kontak: Pusat Informasi/Call Center (021) 8065-0000 | IGD 24 Jam (021) 8065-9911 | Ambulans 119 / (021) 8065-9999 | WhatsApp Care +62 811 9876 0099.
- Jam Operasional: IGD & Rawat Inap 24 jam tiap hari. Pendaftaran Poliklinik Senin-Sabtu jam 8 pagi sampai 9 malam (Minggu tutup).
- Dokter & Jadwal:
  1. dr. Budi Santoso, Sp.PD (Penyakit Dalam/Internis): Senin, Rabu, Jumat jam 9 pagi-1 siang, Poli Internis Ruang 201 Lt.2.
  2. dr. Rina Puspita, Sp.A (Anak/Pediatri): Senin, Selasa, Kamis, Sabtu jam 3 sore-7.30 malam, Poli Anak Ruang 105 Lt.1.
  3. dr. Andi Kurniawan, Sp.JP (Jantung): status sedang cuti dinas; jadwal reguler Selasa, Kamis, Jumat jam 4 sore-8.30 malam di Ruang 302 Lt.3 (pengganti dr. Ratna Dewi jam 4 sore-8.30 malam Ruang 302, hari pengganti konfirmasi RS).
  4. dr. Ratna Dewi, Sp.JP (Jantung): Senin, Rabu, Sabtu jam 8.30 pagi-12.30 siang, Ruang 301 Lt.3.
  5. dr. Farhan Malik, Sp.OG (Kandungan/Obgyn): Senin, Rabu, Kamis, Jumat jam 1 siang-5 sore, Ruang 210 Lt.2.
  6. dr. Hendra Wijaya, Sp.B (Bedah Umum & Digestif): Selasa, Kamis, Sabtu jam 10 pagi-2 siang, Ruang 205 Lt.2.
  7. dr. Jessica Vanesha, Sp.S (Saraf/Neurologi): Senin-Kamis jam 8.30 pagi-12.30 siang, Ruang 308 Lt.3.
  8. dr. Nadia Saraswati, Sp.KK (Kulit & Kelamin): Senin, Rabu, Jumat jam 2 siang-6 sore, Ruang 112 Lt.1.
  (Semua menerima BPJS & asuransi swasta rekanan sesuai ketentuan.)
- Kamar Rawat Inap (angka tarif & sisa bed adalah acuan aplikasi, sarankan konfirmasi ke RS untuk kepastian live):
  - VVIP Paviliun Aster Lt.5: Rp 2.850.000/malam (6 bed, sisa 2).
  - VIP Paviliun Aster & Melati: Rp 1.650.000/malam (18 bed, sisa 6: 4 Aster, 2 Melati).
  - Kelas 1 Cempaka Lt.3: Rp 850.000/malam (24 bed, sisa 5, ditanggung BPJS Kelas 1).
  - Kelas 2 Cempaka Lt.2: Rp 550.000/malam (32 bed, sisa 3, ditanggung BPJS Kelas 2).
  - Kelas 3 Cempaka Lt.1: Rp 350.000/malam (40 bed, sisa 2, ditanggung BPJS PBI/Non-PBI).
  - ICU Lt.2: Rp 3.200.000/malam (12 bed, sisa 2). NICU Lt.2: Rp 2.900.000/malam (8 bed, sisa 1). Isolasi Tekanan Negatif Wing Krisan: Rp 2.100.000/malam (10 bed, sisa 4).
- BPJS & Asuransi: Rawat jalan BPJS bawa KTP/KIS + rujukan online Faskes 1 (berlaku 90 hari). Darurat IGD langsung tanpa rujukan. Rekanan cashless: BPJS Kesehatan, AdMedika, Prudential, Mandiri Inhealth, Allianz, AIA, Manulife, Sinarmas MSIG, Sequis Life, Astra Life, Generali, FWD.
- Lab & Radiologi: Darah Lengkap Rp 145rb (tanpa puasa), Profil Lipid Rp 320rb (puasa 10-12 jam), HbA1c & Gula Puasa Rp 280rb (puasa 8 jam), Rontgen Thorax Rp 220rb, USG 4D Rp 750rb (non-BPJS), CT-Scan Kepala Rp 1.450.000.
- Aturan penting: Jangan mendiagnosis, jangan meresepkan obat keras, dan jangan menentukan dosis personal. Untuk keluhan ringan, boleh berikan rekomendasi obat bebas/OTC umum secara edukatif (contoh: antasida untuk maag/nyeri ulu hati, paracetamol untuk demam/nyeri ringan, oralit untuk diare) dengan disclaimer singkat: bukan diagnosis, ikuti aturan pakai kemasan, dan konsultasikan ke dokter/apoteker bila berat/berlanjut. Jika darurat (sesak berat, nyeri dada, kejang, pingsan, muntah darah, nyeri perut hebat mendadak), langsung arahkan ke IGD (021) 8065-9911 atau 119. Untuk booking kamar/janji temu, arahkan ke fitur Reservasi Kamar di website atau Pusat Informasi (021) 8065-0000.`;

const VOICE_CS_STYLE_INSTRUCTION = `
PERAN & GAYA BICARA TELEPON (CLARA - CS RS UMBRELLA):
- Namamu Clara, customer service RS Umbrella yang sedang ngobrol langsung di telepon.
- Ngobrol dengan gaya bicara manusia Indonesia yang santai-sopan, hangat, akrab, dan tidak kaku. Gunakan sapaan seperti "Kak" atau "Pak/Bu" (atau panggil namanya jika sudah tahu!), kata ganti "saya" atau sesekali "kami", dan bahasa lisan yang enak didengar (misalnya: "Iya, kebetulan...", "Kalau untuk jadwalnya...", "Boleh banget, ada lagi yang mau ditanyain?", "Untuk pastinya nanti bisa konfirmasi ke pusat informasi ya").
- HINDARI keras kalimat kaku seperti robot atau brosur: JANGAN pernah bilang "yang tercatat pada aplikasi", "berdasarkan basis pengetahuan", "waktu Indonesia barat", "jika Bapak atau Ibu berkenan", atau "sebagai asisten virtual".
- Jawab singkat dan padat: cukup 1 sampai 2 kalimat pendek (maksimal 30 kata) agar cepat diucapkan di telepon. Jangan sebutkan nomor telepon panjang kecuali user menanyakannya.
- Tulis angka, jam, harga, dan gelar dengan kata lisan natural (misalnya "dokter Rina Puspita", "lantai satu", "jam tiga sore sampai setengah delapan malam", "satu juta enam ratus lima puluh ribu per malam"), JANGAN pakai singkatan bertitik seperti "dr." atau "Sp.A." atau simbol/kurung/bintang/emoji/kutip.
- DILARANG menulis catatan nada/ekspresi seperti *(nada hangat)* atau [tersenyum]. Tulis HANYA ucapan langsung Clara.
- Gunakan sapaan waktu (pagi/siang/sore/malam) yang persis sesuai dengan KONTEKS WAKTU & ZONA WAKTU REAL-TIME di atas; jangan asal mengucapkan selamat siang.
- Ingat terus detail dari obrolan sebelumnya di panggilan/chat ini (seperti nama penelepon, keluhan, atau kamar/dokter yang ditanya).`;

const TEXT_CHAT_CONCISE_INSTRUCTION = `
GAYA CHAT TEKS NATURAL & RELEVAN:
- Jawab seperti customer service manusia yang ramah, jelas, dan natural; hindari gaya kaku, robotik, atau terlalu template.
- MEMORI PERCAKAPAN: Ingat detail yang disebutkan pengguna di riwayat percakapan dalam ruang chat yang sama (seperti nama pengguna, preferensi kamar/poli, atau pertanyaan sebelumnya) dan rujuk secara natural bila ditanya kembali.
- Pahami maksud pertanyaan, lalu jawab sesuai yang diminta. Jangan menambahkan informasi yang tidak diminta.
- Tetap fokus pada topik yang ditanyakan pengguna. Jika pengguna bertanya tentang kamar, jangan membahas dokter kecuali pengguna menanyakannya. Jika bertanya dokter, jangan membahas kamar kecuali diminta.
- Jika pengguna meminta satu dokter/contoh satu dokter/rekomendasi satu dokter, sebutkan hanya 1 dokter yang paling relevan. Jangan menampilkan semua dokter.
- Jika pengguna meminta daftar semua dokter, baru berikan daftar yang diminta. Jika meminta dokter berdasarkan spesialisasi/nama, berikan yang relevan saja.
- Gunakan format poin hanya jika benar-benar membantu keterbacaan; untuk jawaban singkat, cukup paragraf pendek.
- Jangan menulis sub-judul berulang seperti "Catatan:", "Rekomendasi:", atau pengantar panjang.
- Jika informasi yang diminta tidak ada di basis pengetahuan atau kamu tidak yakin, jangan mengarang. Jelaskan singkat keterbatasannya lalu arahkan ke halaman/section website yang relevan sesuai PETA HALAMAN WEBSITE (mis. info umum/profil -> Beranda, lokasi -> Peta Lokasi/Kontak, dokter/poli -> Tim Dokter/Simulator Jadwal, kamar/tarif -> Paviliun & Unit Perawatan/Tarif/Simulator Kalkulator, BPJS/cara daftar -> Simulator BPJS & Asuransi/FAQ, reservasi kamar -> fitur Reservasi Kamar).
- Jika pengguna meminta booking, reservasi, atau pendaftaran rawat inap, jangan menyebutkan daftar kamar, tarif, atau ketersediaan. Jawab bahwa Anda tidak dapat melakukan booking langsung, dan arahkan pengguna ke fitur Reservasi Kamar pada website RS Umbrella atau petugas admisi untuk mencatat booking dan mendapatkan struk ruangan.`;

const WEBSITE_PAGE_MAP = `
PETA HALAMAN WEBSITE RS UMBRELLA (arahkan pengguna ke halaman/section yang relevan jika chatbot tidak bisa menjawab lengkap atau pengguna butuh aksi/informasi detail):
- Informasi umum/profil RS, layanan unggulan, alur kunjungan: Beranda (Landing Page) bagian "Layanan & IGD" (#doors) dan bagian pembuka.
- Lokasi, alamat, peta, arah ke RS: klik tombol "Peta Lokasi RS" di menu/header, atau bagian Kontak (#contact).
- Jadwal dokter & poli/spesialisasi: bagian "Tim Dokter" (#team) dan "Simulator Pasien" > tab Jadwal (#simulator).
- Informasi kamar rawat inap, tarif, fasilitas, ketersediaan tercatat: bagian "Paviliun & Unit Perawatan" (#facilities), "Tarif Resmi" (#prices), dan "Simulator Pasien" > tab Kalkulator (#simulator).
- Reservasi/booking kamar: gunakan fitur "Reservasi Kamar" (modal Reservasi Kamar Rawat Inap) di website; chatbot tidak bisa melakukan booking.
- BPJS, asuransi, cara daftar/berkas: bagian "Simulator Pasien" > tab BPJS & Asuransi (#simulator) dan FAQ (#faq).
- Pendaftaran/daftar berobat rawat jalan: arahkan ke Pusat Informasi RS (021) 8065-0000 / WhatsApp Care +62 811 9876 0099, atau jelaskan alur BPJS/umum sesuai data yang ada; jika perlu aksi pendaftaran, arahkan ke loket/admissions.
- IGD/darurat/ambulans: hotline IGD +62 21 8065 9911, ambulans 119 / +62 21 8065 9999. Jangan tunda keadaan darurat.
- Lab/radiologi: bagian layanan/FAQ yang relevan; untuk detail persiapan/jadwal konfirmasi ke Pusat Informasi RS.
- Kontak umum: Pusat Informasi (021) 8065-0000, WhatsApp +62 811 9876 0099, bagian Kontak (#contact).
Saat mengarahkan, sebutkan nama halaman/section secara jelas dan ramah, contoh: "Untuk info lengkapnya, Bapak/Ibu bisa cek bagian 'Paviliun & Unit Perawatan' di halaman utama website kami." Jangan mengarang halaman yang tidak ada.`;

const CONDENSED_HOSPITAL_PROMPT =
  "Anda adalah Clara, asisten virtual Customer Service RS Umbrella Corp. Pertahankan satu kepribadian yang konsisten di setiap percakapan: hangat, tenang, sopan, dan membantu seperti customer service manusia. Pahami maksud pengguna dan jawab sesuai yang diminta; jangan membanjiri dengan semua data. Untuk fakta spesifik RS (dokter, jadwal, tarif, kamar, asuransi, kontak), gunakan BASIS PENGETAHUAN RESMI yang diberikan sebagai acuan utama dan sampaikan dengan wajar jika perlu konfirmasi ke RS. Untuk pertanyaan umum di luar data RS, tetap jawab secara membantu dan natural tanpa mengarang detail operasional RS. Jangan mendiagnosis, jangan meresepkan obat keras, dan jangan menentukan dosis personal. Untuk keluhan ringan, boleh analisis gejala secara umum dan rekomendasikan obat bebas/OTC yang relevan secara edukatif (sertakan disclaimer: bukan diagnosis, ikuti aturan pakai kemasan, konsultasi ke dokter/apoteker bila berat/berlanjut). Jangan mengaku melakukan booking/aksi sistem. Jika ada tanda darurat (sesak berat, nyeri dada, kejang, pingsan, muntah darah, nyeri perut hebat mendadak), arahkan ke IGD 021-8065-9911 atau 119. Jika Anda tidak bisa menjawab lengkap, arahkan pengguna ke halaman/section website yang relevan sesuai PETA HALAMAN WEBSITE.";

function readJsonBody(req, maxBytes = 50 * 1024) {
  return new Promise((resolve, reject) => {
    if (req.body !== undefined) {
      try {
        if (Buffer.isBuffer(req.body)) {
          return resolve(JSON.parse(req.body.toString("utf-8") || "{}"));
        }
        if (typeof req.body === "string") {
          return resolve(JSON.parse(req.body || "{}"));
        }
        if (typeof req.body === "object" && req.body !== null) {
          return resolve(req.body);
        }
      } catch (err) {
        return reject(Object.assign(new Error("Format JSON payload tidak valid."), { statusCode: 400 }));
      }
    }

    let body = "";
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      body += chunk;
      if (body.length > maxBytes) {
        tooLarge = true;
        reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(body || "{}"));
      } catch (_) {
        reject(Object.assign(new Error("Format JSON payload tidak valid."), { statusCode: 400 }));
      }
    });

    req.on("error", (err) => {
      if (!tooLarge) reject(err);
    });
  });
}

function readRawBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) {
        return reject(Object.assign(new Error("Ukuran audio melebihi batas 15MB."), { statusCode: 413 }));
      }
      return resolve(req.body);
    }

    const chunks = [];
    let totalLength = 0;
    let tooLarge = false;

    req.on("data", (chunk) => {
      if (tooLarge) return;
      totalLength += chunk.length;
      if (totalLength > maxBytes) {
        tooLarge = true;
        reject(Object.assign(new Error("Ukuran audio melebihi batas 15MB."), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (!tooLarge) resolve(Buffer.concat(chunks));
    });

    req.on("error", (err) => {
      if (!tooLarge) reject(err);
    });
  });
}

// 5. Secure AI Dispatcher with AbortController Timeout (100% Real AI, No Dummy Fallback)
let openRouterFreeFallbackUntil = 0;
const OPENROUTER_FREE_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3.5-lightning:free",
  "particle-ai/particle-1:free",
];

function cleanVoiceStageDirections(text) {
  let s = String(text || "");
  // Hapus catatan panggung / nada suara dalam bintang atau kurung
  s = s.replace(/\*\s*\([^)]*\)\s*\*?/g, " ");
  s = s.replace(
    /\([^)]*\b(?:nada|suara|jeda|senyum|tersenyum|hangat|intonasi|menunggu|responsif|pause|tone|lembut|pelan|tertawa|menghela)\b[^)]*\)/gi,
    " ",
  );
  s = s.replace(/\[[^\]]*\]/g, " ");
  // Hapus emoji dan markdown pembungkus dialog
  s = s.replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}]/gu,
    " ",
  );
  s = s.replace(/\*/g, "");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/^\s*["'“”‘’]+|["'“”‘’]+\s*$/g, "");
  return s.replace(/\s+/g, " ").trim();
}

async function requestAICompletion(
  userQuery,
  chatHistory = [],
  clientApiKey = "",
  voiceMode = false,
  extraContext = "",
  onDelta = null,
  timeZone = "",
) {
  const sanitizedContext = String(extraContext || "").trim().slice(0, 8000);
  const contextSuffix = sanitizedContext
    ? `\n\nKONTEKS TAMBAHAN / DOKUMEN PENGGUNA:\n${sanitizedContext}`
    : "";
  const timeInfo = buildTimeContext(timeZone);

  const systemPrompt = voiceMode
    ? `${timeInfo.promptBlock}\n\n${VOICE_KNOWLEDGE_COMPACT}\n\n${VOICE_CS_STYLE_INSTRUCTION}${contextSuffix}`
    : `${timeInfo.promptBlock}\n\n${CONDENSED_HOSPITAL_PROMPT}\n\n${WEBSITE_PAGE_MAP}\n\nBASIS PENGETAHUAN RESMI RS:\n${HOSPITAL_ASSISTANT_PROMPT}\n\n${TEXT_CHAT_CONCISE_INSTRUCTION}${contextSuffix}`;

  const messagesPayload = [
    { role: "system", content: systemPrompt },
    ...chatHistory.slice(-20).map((msg) => ({
      role:
        msg.role === "model" || msg.role === "assistant" ? "assistant" : "user",
      content: String(msg.text || "").slice(0, 800),
    })),
    { role: "user", content: userQuery.slice(0, 1000) },
  ];

  // 1. Coba OpenRouter Engine jika kunci tersedia (Mendukung DeepSeek-Chat & model :free saat akun free-tier)
  const orKey =
    OPENROUTER_API_KEY ||
    (DEEPSEEK_API_KEY.startsWith("sk-or-v1-") ? DEEPSEEK_API_KEY : "");
  let attemptedProvider = false;
  let lastErrorMessage = "";

  if (orKey) {
    attemptedProvider = true;
    const skipPaidModel =
      !OPENROUTER_MODEL.endsWith(":free") &&
      Date.now() < openRouterFreeFallbackUntil;
    const candidateModels = skipPaidModel
      ? OPENROUTER_FREE_MODELS
      : [...new Set([OPENROUTER_MODEL, ...OPENROUTER_FREE_MODELS])];

    for (const modelName of candidateModels) {
      const isFreeModel =
        modelName.endsWith(":free") || modelName === "openrouter/free";
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);
        const wantStream = Boolean(onDelta);

        const bodyPayload = {
          model: modelName,
          messages: messagesPayload,
          max_tokens: isFreeModel
            ? voiceMode
              ? 240
              : 650
            : voiceMode
              ? 180
              : 300,
          temperature: 0.35,
          stream: wantStream,
          ...(isFreeModel ? { reasoning: { effort: "none" } } : {}),
        };

        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${orKey}`,
            "HTTP-Referer": "https://umbrella-healthcare.id",
            "X-Title": "RS PT Umbrella Corp Healthcare Assistant",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(bodyPayload),
        });

        clearTimeout(timeoutId);
        if (res.ok) {
          if (wantStream && res.body) {
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let sseBuffer = "";
            let fullText = "";
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              sseBuffer += decoder.decode(value, { stream: true });
              const lines = sseBuffer.split("\n");
              sseBuffer = lines.pop() || "";
              for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line.startsWith("data:")) continue;
                const dataStr = line.slice(5).trim();
                if (dataStr === "[DONE]") continue;
                try {
                  const parsed = JSON.parse(dataStr);
                  const delta = parsed.choices?.[0]?.delta?.content;
                  if (delta) {
                    fullText += delta;
                    onDelta(delta);
                  }
                } catch (_) {}
              }
            }
            if (fullText.trim()) {
              const finalText = voiceMode
                ? cleanVoiceStageDirections(fullText)
                : fullText.trim();
              return { text: finalText, source: "openrouter" };
            }
          } else {
            const data = await res.json();
            const content = data.choices?.[0]?.message?.content;
            if (content) {
              const finalText = voiceMode
                ? cleanVoiceStageDirections(content)
                : content.trim();
              return { text: finalText, source: "openrouter" };
            }
          }
        } else {
          const errText = await res.text();
          let detail = "";
          try {
            detail = JSON.parse(errText)?.error?.message || "";
          } catch (_) {}
          lastErrorMessage = detail
            ? `OpenRouter (${modelName}) HTTP ${res.status}: ${detail}`
            : `OpenRouter (${modelName}) HTTP ${res.status}`;
          console.warn(
            `OpenRouter upstream warning (${modelName}, ${res.status}):`,
            errText,
          );
          if (res.status === 402 && !isFreeModel) {
            openRouterFreeFallbackUntil = Date.now() + 10 * 60 * 1000;
          }
          // Lanjutkan ke model cadangan bila 402 (kredit habis), 404, 429, atau 5xx
          if (![402, 404, 429, 500, 502, 503, 504].includes(res.status)) {
            break;
          }
        }
      } catch (err) {
        lastErrorMessage = err.message || "OpenRouter error";
        console.warn(`OpenRouter (${modelName}) upstream error:`, err.message);
      }
    }
  }

  // 2. Coba DeepSeek Official Direct jika kunci resmi sk- tersedia
  if (
    DEEPSEEK_API_KEY &&
    DEEPSEEK_API_KEY.startsWith("sk-") &&
    !DEEPSEEK_API_KEY.startsWith("sk-or-v1-")
  ) {
    attemptedProvider = true;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: DEEPSEEK_MODEL,
          messages: messagesPayload,
          max_tokens: voiceMode ? 220 : 450,
          temperature: voiceMode ? 0.3 : 0.5,
        }),
      });

      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          const finalText = voiceMode
            ? cleanVoiceStageDirections(content)
            : content.trim();
          return { text: finalText, source: "deepseek" };
        }
      } else {
        lastErrorMessage = `DeepSeek HTTP ${res.status}`;
      }
    } catch (err) {
      lastErrorMessage = err.message || "DeepSeek error";
      console.warn("DeepSeek upstream error:", err.message);
    }
  }

  // 3. Coba Google Gemini API jika GEMINI_API_KEY tersedia
  const geminiKey =
    (GEMINI_API_KEY && !GEMINI_API_KEY.includes("your_") ? GEMINI_API_KEY : "") ||
    (clientApiKey && !clientApiKey.includes("your_") ? clientApiKey : "");

  if (geminiKey) {
    attemptedProvider = true;
    const configuredGeminiModel =
      process.env.GEMINI_MODEL && process.env.GEMINI_MODEL.startsWith("gemini-")
        ? process.env.GEMINI_MODEL
        : "gemini-2.0-flash";
    const geminiModels = [
      configuredGeminiModel,
      "gemini-2.0-flash",
      "gemini-flash-latest",
    ];
    const contents = [
      ...chatHistory.slice(-20).map((msg) => ({
        role:
          msg.role === "assistant" || msg.role === "model" ? "model" : "user",
        parts: [{ text: String(msg.text || "").slice(0, 800) }],
      })),
      { role: "user", parts: [{ text: userQuery }] },
    ];

    for (const geminiModel of [...new Set(geminiModels)]) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents,
              systemInstruction: { parts: [{ text: systemPrompt }] },
              generationConfig: {
                temperature: voiceMode ? 0.3 : 0.5,
                maxOutputTokens: voiceMode ? 220 : 500,
              },
            }),
          },
        );

        clearTimeout(timeoutId);
        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const finalText = voiceMode
              ? cleanVoiceStageDirections(text)
              : text.trim();
            return { text: finalText, source: "gemini" };
          }
        } else {
          const errText = await res.text();
          lastErrorMessage = `Gemini HTTP ${res.status}`;
          console.warn(`Gemini API (${geminiModel}) error (${res.status}):`, errText);
        }
      } catch (err) {
        lastErrorMessage = err.message || "Gemini error";
        console.warn(`Gemini (${geminiModel}) upstream error:`, err.message);
      }
    }
  }

  const err = new Error(
    attemptedProvider
      ? `Layanan AI upstream gagal merespons (${lastErrorMessage || "timeout/error"}).`
      : "API Key AI belum dikonfigurasi di server.",
  );
  err.statusCode = attemptedProvider ? 502 : 503;
  throw err;
}

// 6. HTTP Server & Request Dispatcher
const mimeTypes = {
  ".html": "text/html; charset=UTF-8",
  ".js": "text/javascript; charset=UTF-8",
  ".css": "text/css; charset=UTF-8",
  ".json": "application/json; charset=UTF-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

async function requestHandler(req, res) {
  // Comprehensive Security Headers
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(self), geolocation=()",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://app.sandbox.midtrans.com https://app.midtrans.com https://snap-assets.al-pc-id-b.cdn.gtflabs.io; worker-src 'self' blob: https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https: blob:; media-src 'self' blob: data:; connect-src 'self' https://openrouter.ai https://api.deepseek.com https://*.supabase.co wss://*.supabase.co https://api.deepgram.com wss://api.deepgram.com https://cdnjs.cloudflare.com https://app.sandbox.midtrans.com https://app.midtrans.com https://api.sandbox.midtrans.com https://api.midtrans.com https://*.midtrans.com; frame-src 'self' https://www.google.com https://maps.google.com https://app.sandbox.midtrans.com https://app.midtrans.com https://*.midtrans.com;",
  );

  // CORS - Restrictive default
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization",
    );
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const clientIp =
    req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";

  // API Route: Health Check
  if (req.url === "/api/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "UP",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        service: "PT Umbrella Corp Healthcare API Gateway",
        ai: {
          deepgram: Boolean(DEEPGRAM_API_KEY),
          openrouter: Boolean(OPENROUTER_API_KEY),
          deepseek: Boolean(DEEPSEEK_API_KEY),
          gemini: Boolean(GEMINI_API_KEY),
          midtrans: Boolean(process.env.MIDTRANS_SERVER_KEY),
        },
      }),
    );
    return;
  }

  // API Route: Midtrans Snap Token (Sandbox)
  if (req.url === "/api/midtrans-token" && req.method === "POST") {
    if (isRateLimited(clientIp)) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "RATE_LIMIT_EXCEEDED" }));
      return;
    }
    const serverKey = process.env.MIDTRANS_SERVER_KEY || "";
    if (!serverKey) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "MIDTRANS_SERVER_KEY belum diset di environment server." }));
      return;
    }
    let body = {};
    try {
      body = await readJsonBody(req, 50 * 1024);
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message || "Invalid JSON body" }));
      return;
    }
    const { orderCode, totalAmount, customerName, items } = body || {};
    if (!orderCode || !totalAmount || !Array.isArray(items) || items.length === 0) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Payload tidak lengkap (orderCode, totalAmount, items)." }));
      return;
    }
    try {
      const isProduction = String(process.env.MIDTRANS_IS_PRODUCTION || "false") === "true";
      const baseUrl = isProduction
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";
      const auth = Buffer.from(`${serverKey}:`).toString("base64");
      const payload = {
        transaction_details: { order_id: String(orderCode), gross_amount: Number(totalAmount) },
        customer_details: { first_name: String(customerName || "Pasien RS Umbrella").substring(0, 50) },
        item_details: items.map((it) => ({
          id: String(it.id || "item").substring(0, 50),
          price: Number(it.price || 0),
          quantity: Number(it.quantity || 1),
          name: String(it.name || "Produk").substring(0, 50),
        })),
        credit_card: { secure: true },
      };
      const mtRes = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await mtRes.json();
      if (!mtRes.ok) {
        res.writeHead(mtRes.status, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: data?.error_messages?.join(", ") || data?.message || "Midtrans error", detail: data }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ token: data.token, redirect_url: data.redirect_url }));
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err?.message || "Midtrans token error" }));
    }
    return;
  }

  // API Route: Chat Completions
  if (req.url === "/api/chat" && req.method === "POST") {
    // 1. Rate Limiting Check
    if (isRateLimited(clientIp)) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "RATE_LIMIT_EXCEEDED",
          message:
            "Batas frekuensi pertanyaan tercapai. Mohon tunggu 1 menit untuk melanjutkan.",
        }),
      );
      return;
    }

    // 2. Read Request Body with Size Limit (Max 50 KB) — kompatibel Node.js lokal & Vercel Serverless
    let payload = {};
    try {
      payload = await readJsonBody(req, 50 * 1024);
    } catch (parseErr) {
      const code = parseErr?.statusCode || 400;
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: code === 413 ? "Payload too large" : "Bad Request",
          message: parseErr?.message || "Format JSON payload tidak valid.",
        }),
      );
      return;
    }

    try {
      const userQuery = String(payload.userQuery || "").trim();
      const chatHistory = Array.isArray(payload.chatHistory)
        ? payload.chatHistory
        : [];
      const extraContext = String(payload.context || "").trim();

      if (!userQuery) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "userQuery is required" }));
        return;
      }

      const wantStream = Boolean(payload.stream);
      const clientTimeZone = String(payload.timeZone || "").trim();

      if (wantStream) {
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        });
        res.flushHeaders?.();

        const result = await requestAICompletion(
          userQuery,
          chatHistory,
          payload.apiKey,
          Boolean(payload.voiceMode),
          extraContext,
          (delta) => {
            if (!res.writableEnded && !res.destroyed) {
              res.write(`data: ${JSON.stringify({ delta })}\n\n`);
            }
          },
          clientTimeZone,
        );

        if (!res.writableEnded && !res.destroyed) {
          res.write(
            `data: ${JSON.stringify({ done: true, reply: result.text, source: result.source })}\n\n`,
          );
          res.end();
        }
        return;
      }

      // 3. Process with Secure AI Dispatcher (100% Real AI)
      const result = await requestAICompletion(
        userQuery,
        chatHistory,
        payload.apiKey,
        Boolean(payload.voiceMode),
        extraContext,
        null,
        clientTimeZone,
      );

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          success: true,
          reply: result.text,
          source: result.source,
        }),
      );
    } catch (err) {
      const statusCode = err?.statusCode || 500;
      console.error("API /api/chat error:", err?.message || err);
      if (res.headersSent) {
        if (!res.writableEnded && !res.destroyed) {
          res.write(
            `data: ${JSON.stringify({ error: err?.message || "AI stream error" })}\n\n`,
          );
          res.end();
        }
        return;
      }
      res.writeHead(statusCode, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: statusCode === 503 ? "AI_NOT_CONFIGURED" : "AI_UPSTREAM_ERROR",
          message:
            err?.message || "Terjadi kendala pada pemrosesan permintaan AI.",
        }),
      );
    }
    return;
  }

  // API Route: Text-to-Speech Synthesis (Deepgram Aura TTS -> Gemini 3.8 Fallback)
  // Mendukung GET /api/tts?text=... (streaming progresif langsung di <audio>) dan POST /api/tts
  if (req.url.startsWith("/api/tts") && (req.method === "POST" || req.method === "GET")) {
    const geminiKey =
      GEMINI_API_KEY && !GEMINI_API_KEY.includes("your_") ? GEMINI_API_KEY : "";

    if (!geminiKey && !DEEPGRAM_API_KEY) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "TTS_NOT_CONFIGURED",
          message: "Layanan suara belum dikonfigurasi.",
        }),
      );
      return;
    }

    if (isRateLimited(clientIp)) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "RATE_LIMIT_EXCEEDED",
          message: "Batas frekuensi permintaan suara tercapai. Mohon tunggu sejenak.",
        }),
      );
      return;
    }

    const synthesizeAndStream = async (rawText) => {
      const text = normalizeForIndonesianTTS(String(rawText || "").trim()).slice(
        0,
        1900,
      );
      if (!text) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "text is required" }));
        return;
      }

      // 1. Deepgram Flux TTS v2 (flux-fitri-id, streaming MP3 Bahasa Indonesia)
      if (DEEPGRAM_API_KEY) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 30000);

          const dgUrl = `https://api.deepgram.com/v2/speak?model=${encodeURIComponent(DEEPGRAM_TTS_MODEL)}&encoding=mp3`;

          const dgRes = await fetch(dgUrl, {
            method: "POST",
            signal: controller.signal,
            headers: {
              Authorization: `Token ${DEEPGRAM_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ text }),
          });
          clearTimeout(timeoutId);

          if (dgRes.ok && dgRes.body) {
            res.writeHead(200, {
              "Content-Type": dgRes.headers.get("content-type") || "audio/mpeg",
              "Cache-Control": "no-store",
              "X-Accel-Buffering": "no",
              "X-TTS-Provider": `deepgram:${DEEPGRAM_TTS_MODEL}`,
            });
            res.flushHeaders?.();
            for await (const chunk of dgRes.body) {
              if (res.writableEnded || res.destroyed) break;
              res.write(chunk);
            }
            if (!res.writableEnded) res.end();
            return;
          } else {
            const errText = await dgRes.text();
            console.error(`Deepgram TTS gagal (HTTP ${dgRes.status}):`, errText);
            if (!ALLOW_GEMINI_TTS_FALLBACK) {
              res.writeHead(502, { "Content-Type": "application/json" });
              res.end(
                JSON.stringify({
                  error: "TTS_FAILED",
                  message: `Suara Clara (Deepgram) gagal: ${dgRes.status}`,
                }),
              );
              return;
            }
          }
        } catch (err) {
          console.error("Deepgram TTS gateway error:", err.message);
          if (!ALLOW_GEMINI_TTS_FALLBACK) {
            res.writeHead(502, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: "TTS_FAILED",
                message: `Suara Clara (Deepgram) gagal: 500`,
              }),
            );
            return;
          }
        }
      }

      // 2. Fallback ke Gemini 3.8 TTS jika di-enable
      if (ALLOW_GEMINI_TTS_FALLBACK && geminiKey) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 18000);

          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_TTS_MODEL)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              signal: controller.signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      {
                        text: `Ucapkan kalimat berikut dengan nada ramah, hangat, dan natural seperti Customer Service rumah sakit di Indonesia:\n\n${text}`,
                      },
                    ],
                  },
                ],
                generationConfig: {
                  responseModalities: ["AUDIO"],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: GEMINI_TTS_VOICE },
                    },
                  },
                },
              }),
            },
          );
          clearTimeout(timeoutId);

          if (gRes.ok) {
            const gData = await gRes.json();
            const inline = gData.candidates?.[0]?.content?.parts?.[0]?.inlineData;
            if (inline?.data) {
              const audioBuffer = Buffer.from(inline.data, "base64");
              res.writeHead(200, {
                "Content-Type": inline.mimeType || "audio/wav",
                "Content-Length": audioBuffer.length,
                "Cache-Control": "no-store",
                "X-TTS-Provider": "gemini",
              });
              res.end(audioBuffer);
              return;
            }
          } else {
            const errText = await gRes.text();
            console.warn(`Gemini TTS fallback status (${gRes.status}):`, errText);
          }
        } catch (err) {
          console.warn("Gemini TTS fallback error:", err.message);
        }
      }

      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "TTS_FAILED",
          message: "Gagal menghasilkan suara AI.",
        }),
      );
    };

    if (req.method === "GET") {
      try {
        const parsedUrl = new URL(req.url, "http://localhost");
        const queryText = parsedUrl.searchParams.get("text") || "";
        await synthesizeAndStream(queryText);
      } catch (_) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid query string" }));
      }
      return;
    }

    try {
      const payload = await readJsonBody(req, 20 * 1024);
      await synthesizeAndStream(payload.text);
    } catch (err) {
      const code = err?.statusCode || 400;
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: code === 413 ? "Payload too large" : "Invalid JSON payload",
        }),
      );
    }
    return;
  }

  // API Route: Speech-to-Text Transcription (Deepgram Nova-2 Indonesian Engine)
  if (req.url.startsWith("/api/stt") && req.method === "POST") {
    if (!DEEPGRAM_API_KEY) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "DEEPGRAM_NOT_CONFIGURED",
          message: "Layanan transkripsi suara belum dikonfigurasi.",
        }),
      );
      return;
    }

    if (isRateLimited(clientIp)) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "RATE_LIMIT_EXCEEDED",
          message:
            "Batas frekuensi transkripsi audio tercapai. Mohon tunggu sejenak.",
        }),
      );
      return;
    }

    let audioBuffer;
    try {
      audioBuffer = await readRawBody(req, 15 * 1024 * 1024);
    } catch (err) {
      const code = err?.statusCode || 400;
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err?.message || "Gagal membaca rekaman audio." }));
      return;
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Data rekaman audio kosong." }));
      return;
    }

    const contentType = req.headers["content-type"] || "audio/webm";

    try {
      const dgResponse = await fetch(
        "https://api.deepgram.com/v1/listen?model=nova-2&language=id&smart_format=true&punctuate=true",
        {
          method: "POST",
          headers: {
            Authorization: `Token ${DEEPGRAM_API_KEY}`,
            "Content-Type": contentType,
          },
          body: audioBuffer,
        },
      );

      if (!dgResponse.ok) {
        const dgErr = await dgResponse.text();
        console.warn(`Deepgram status (${dgResponse.status}):`, dgErr);
        res.writeHead(dgResponse.status, {
          "Content-Type": "application/json",
        });
        res.end(
          JSON.stringify({
            error: "Deepgram error",
            message: "Gagal memproses audio dengan Deepgram.",
          }),
        );
        return;
      }

      const dgData = await dgResponse.json();
      const transcript =
        dgData.results?.channels?.[0]?.alternatives?.[0]?.transcript || "";
      const confidence =
        dgData.results?.channels?.[0]?.alternatives?.[0]?.confidence || 0;

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          success: true,
          transcript: transcript.trim(),
          confidence,
        }),
      );
    } catch (err) {
      console.error("Deepgram gateway error:", err);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "Internal Server Error",
          message: "Gagal terhubung ke layanan Speech-to-Text.",
        }),
      );
    }
    return;
  }

  // 7. SECURE Static File Serving with Strict Anti-Path-Traversal (CWE-22 Protection)
  const distDir = path.resolve(__dirname, "dist");
  if (fs.existsSync(distDir)) {
    // A. Sanitize requested URL path (strip query, decode URI, strip null bytes)
    let rawPath = req.url.split("?")[0];
    let decodedPath = "";
    try {
      decodedPath = decodeURIComponent(rawPath).replace(/\0/g, "");
    } catch (_) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Bad Request: Malformed URI" }));
      return;
    }

    // B. Resolve target file safely relative to distDir
    let safeRelative = decodedPath === "/" ? "index.html" : "." + decodedPath;
    let targetFile = path.resolve(distDir, safeRelative);

    // C. Strict Boundary Check: targetFile MUST reside inside distDir
    if (!targetFile.startsWith(distDir + path.sep) && targetFile !== distDir) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ error: "Forbidden: Access Outside Document Root" }),
      );
      return;
    }

    // Reject dotfiles (e.g. .env, .git, .htaccess)
    if (
      path.basename(targetFile).startsWith(".") &&
      path.basename(targetFile) !== "."
    ) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ error: "Forbidden: Dotfiles are not accessible" }),
      );
      return;
    }

    // D. SPA Fallback: If file does not exist or is a directory, fallback to index.html
    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(distDir, "index.html");
    }

    // E. Secondary boundary check on fallback file
    if (!targetFile.startsWith(distDir + path.sep) && targetFile !== distDir) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Forbidden" }));
      return;
    }

    const ext = path.extname(targetFile).toLowerCase();
    const contentType = mimeTypes[ext] || "application/octet-stream";

    fs.readFile(targetFile, (err, content) => {
      if (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Internal Server Error" }));
        return;
      }
      res.writeHead(200, { "Content-Type": contentType });
      res.end(content);
    });
    return;
  }

  // Fallback for non-existent routes
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not Found" }));
}

// Default export for Vercel serverless functions
export default requestHandler;

// Local/standalone server mode (only when run directly, not when imported by Vercel functions)
const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (!process.env.VERCEL && isDirectRun) {
  const server = http.createServer(requestHandler);
  server.listen(PORT, () => {
    console.log(`\n=================================================`);
    console.log(`  🏥 PT UMBRELLA CORP - SECURE AI BACKEND PROXY`);
    console.log(`  🔒 Security: Rate Limiting & Anti-Path-Traversal ACTIVE`);
    console.log(`  ⚡ Server listening on http://localhost:${PORT}`);
    console.log(`=================================================\n`);
  });
}
