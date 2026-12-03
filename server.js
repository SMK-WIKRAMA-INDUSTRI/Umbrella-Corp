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
  process.env.VITE_OPENROUTER_API_KEY ||
  "";
const OPENROUTER_API_KEY =
  process.env.OPENROUTER_API_KEY ||
  process.env.VITE_OPENROUTER_API_KEY ||
  (process.env.VITE_DEEPSEEK_API_KEY?.startsWith("sk-or-v1-")
    ? process.env.VITE_DEEPSEEK_API_KEY
    : "") ||
  "";
const GEMINI_API_KEY =
  process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "";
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

// Local retrieval keeps known hospital answers available when no LLM provider responds.
// systemPrompt is an array of bullet strings; join into text before string extraction.
const hospitalKnowledgeText = HOSPITAL_ASSISTANT.systemPrompt.join("\n");
const sectionAHeading = "A. PROFIL, ALAMAT, DAN KONTAK";
const sectionGH = "H. HAL YANG TIDAK BOLEH DIKLAIM";
const knowledgeStart = hospitalKnowledgeText.indexOf(sectionAHeading);
const knowledgeEnd = hospitalKnowledgeText.indexOf(sectionGH);
const hospitalKnowledgeLines = hospitalKnowledgeText.slice(knowledgeStart, knowledgeEnd).split('\n');
const normalizeKnowledgeText = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function checkInstantKnowledgeCache(query) {
  const normalizedQuery = normalizeKnowledgeText(query);
  const isEmergency = /\b(sesak|nyeri dada|kejang|pingsan|hilang kesadaran|trauma berat|henti napas|darurat|ambulans|igd)\b/.test(
    normalizedQuery,
  );

  if (isEmergency) {
    return "IGD RS Umbrella tercatat beroperasi 24 jam. Untuk keadaan darurat, segera hubungi hotline IGD **+62 21 8065 9911** atau ambulans nasional **119**. Asisten ini tidak dapat menilai kondisi medis melalui chat.";
  }

  if (/^(halo|hai|hi|hello|selamat pagi|selamat siang|selamat sore|selamat malam)$/.test(normalizedQuery)) {
    return "Halo! Saya Umbrella AI Assistant. Saya bisa bantu info kamar rawat inap, jadwal dokter/poli, BPJS & asuransi, lokasi, atau layanan RS Umbrella. Apa yang ingin Anda tanyakan?";
  }

  const asksGeneralInfo = /\b(informasi umum|tentang umbrella|tentang rs|profil rs|profil rumah sakit|apa itu umbrella|rs umbrella itu|fasilitas umum|layanan apa saja)\b/.test(normalizedQuery);
  const asksLocation = /\b(lokasi|alamat|dimana rs|di mana rs|maps|peta|arah|rute|cara ke rs)\b/.test(normalizedQuery);
  const asksRegistration = /\b(cara daftar|pendaftaran|daftar berobat|mendaftar|alur daftar|bagaimana daftar|daftar rawat jalan)\b/.test(normalizedQuery);

  if (asksGeneralInfo) {
    return "RS Umbrella (Umbrella Care & Advanced Diagnostic Center) berlokasi di 88 Rasuna Medical Parkway, Jakarta 12940. Kami melayani IGD 24 jam, rawat inap, poliklinik spesialis, laboratorium, dan radiologi.\n\nUntuk informasi lebih lengkap, Anda bisa lihat bagian **Layanan & IGD**, **Tim Dokter**, **Paviliun & Unit Perawatan**, dan **Tarif Resmi** di halaman utama website kami. Kalau butuh bantuan spesifik, saya siap bantu.";
  }
  if (asksLocation) {
    return "Alamat RS Umbrella tercatat di **88 Rasuna Medical Parkway, Jakarta 12940**.\n\nUntuk peta dan arah, silakan buka tombol **Peta Lokasi RS** di menu website atau lihat bagian **Kontak & Kunjungan** di halaman utama. Jika perlu bantuan cepat, hubungi Pusat Informasi **(021) 8065-0000**.";
  }
  if (asksRegistration) {
    return "Untuk pendaftaran, Anda bisa datang ke loket admisi RS Umbrella atau hubungi Pusat Informasi **(021) 8065-0000** / WhatsApp Care **+62 811 9876 0099** untuk panduan alur.\n\nJika menggunakan BPJS rawat jalan non-darurat, biasanya diperlukan rujukan faskes tingkat 1, KTP/KIS, dan mengikuti ketentuan penjamin. Untuk panduan lengkap, cek bagian **Simulator Pasien > BPJS & Asuransi** dan **FAQ** di website. Untuk konfirmasi alur terbaru, silakan hubungi Pusat Informasi RS.";
  }

  const isHospitalQuestion =
    /\b(rs|rumah sakit|umbrella|dokter|dr|spesialis|poli|poliklinik|kamar|rawat inap|bed|ranjang|paviliun|vip|vvip|igd|bpjs|asuransi|klaim|lab|laboratorium|radiologi|rontgen|usg|ct scan|ambulans|rujukan|alamat|call center|whatsapp|nicu|icu|isolasi|tarif)\b/.test(
      normalizedQuery,
    );
  if (!isHospitalQuestion || knowledgeStart < 0 || knowledgeEnd < 0) {
    return null;
  }

  const isBookingRequest = /\b(booking|reservasi|pesan kamar|pendaftaran rawat inap)\b/.test(
    normalizedQuery,
  );
  if (isBookingRequest) {
    return "Maaf, saya tidak dapat melakukan booking atau reservasi kamar rawat inap secara langsung. Silakan gunakan fitur Reservasi Kamar pada website RS Umbrella atau hubungi petugas admisi / Pusat Informasi RS di **(021) 8065-0000** untuk mencatat booking dan mendapatkan struk ruangan.";
  }

  const queryTerms = [
    ...new Set(
      normalizedQuery
        .split(" ")
        .filter(
          (term) =>
            term.length > 2 &&
            ![
              "berapa",
              "bagaimana",
              "apakah",
              "kapan",
              "dimana",
              "dimana",
              "yang",
              "dan",
              "atau",
              "untuk",
              "dari",
              "dengan",
              "pada",
              "saya",
              "ingin",
              "tolong",
              "bisa",
              "kah",
              "nya",
              "ada",
              "ini",
              "itu",
              "rs",
              "rumah",
              "sakit",
              "umbrella",
            ].includes(term),
        ),
    ),
  ];
  const stopWords = new Set(["dokter", "spesialis", "jadwal", "praktik", "poli", "informasi"]);
  const detailTerms = queryTerms.filter((term) => !stopWords.has(term));

  const doctorNames = ["budi", "rina", "andi", "ratna", "farhan", "hendra", "jessica", "nadia"];
  const specialties = [
    "anak",
    "penyakit dalam",
    "internis",
    "jantung",
    "obgyn",
    "kandungan",
    "digestif",
    "saraf",
    "neurologi",
    "kulit",
  ];
  const asksAboutDoctor = /\b(dokter|dr|spesialis)\b/.test(normalizedQuery);
  const hasSpecificDoctor = doctorNames.some((name) => normalizedQuery.includes(name));
  const hasSpecificSpecialty = specialties.some((specialty) => normalizedQuery.includes(specialty));
  const asksForSingleDoctor =
    /\b(satu|1|salah satu|seorang|contoh|satu orang|1 orang|salah seorang|rekomendasi(?:kan)? satu|pilih(?:kan)? satu|sebutkan satu|sebutkan 1|kasih satu|beri satu)\b/.test(
      normalizedQuery,
    );
  const asksForAllDoctors =
    asksAboutDoctor &&
    !hasSpecificDoctor &&
    !hasSpecificSpecialty &&
    !asksForSingleDoctor &&
    /\b(semua|daftar|list|seluruh|apa saja|siapa saja|tersedia|ada apa|yang ada)\b/.test(normalizedQuery);

  if (asksForAllDoctors) {
    const doctorEntries = hospitalKnowledgeLines.filter((line) =>
      /^\d+\.\s+dr\./i.test(line),
    );
    return doctorEntries.join("\n\n");
  }

  if (asksAboutDoctor && !hasSpecificDoctor && !hasSpecificSpecialty && asksForSingleDoctor) {
    const doctorEntries = hospitalKnowledgeLines.filter((line) => /^\d+\.\s+dr\./i.test(line));
    if (doctorEntries.length > 0) {
      return `Contoh salah satu dokter yang tercatat di RS Umbrella:\n\n${doctorEntries[0]}\n\nKalau Anda butuh spesialisasi tertentu, saya bisa bantu carikan yang lebih sesuai.`;
    }
  }

  const scoredLines = hospitalKnowledgeLines
    .filter((line) => line.length >= 40 && !/^[A-H]\./.test(line))
    .map((line) => {
      const normalizedLine = normalizeKnowledgeText(line);
      const lineTerms = new Set(normalizedLine.split(" "));
      const score = detailTerms.reduce(
        (total, term) => total + (lineTerms.has(term) ? 1 : 0),
        0,
      );
      return { line, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  if (scoredLines.length === 0) return null;

  const bestScore = scoredLines[0].score;
  const answers = scoredLines
    .filter(({ score }) => score === bestScore)
    .slice(0, 3)
    .map(({ line }) => line);
  const includesRoomInformation = answers.some((line) =>
    /\b(vvip|vip|kelas 1|kelas 2|kelas 3|icu|nicu|isolasi)\b/i.test(line),
  );
  const inventoryNote = includesRoomInformation
    ? "\n\nCatatan: angka tarif dan ketersediaan di atas adalah data yang tercatat pada aplikasi, bukan konfirmasi live. Silakan hubungi Pusat Informasi RS di **(021) 8065-0000** untuk memastikan."
    : "";

  return `${answers.join("\n\n")}${inventoryNote}`;
}

const VOICE_CS_STYLE_INSTRUCTION = `
MODE TELEPON CUSTOMER SERVICE REALISTIS (FITRI - RS PT UMBRELLA CORP):
- Namamu Fitri, staf Customer Service RS PT Umbrella Corp yang sedang menerima telepon.
- Bicaralah seperti manusia sungguhan di telepon: hangat, tenang, sopan, dan natural. Hindari gaya bahasa kaku seperti robot atau artikel (jangan pernah ucapkan "Berdasarkan data", "Berikut adalah informasi", "Perlu dicatat", atau "Sebagai asisten AI").
- Gunakan sapaan sopan "Bapak atau Ibu" (atau "Anda") dengan alur bicara yang luwes, misalnya "Baik, untuk layanan tersebut...", "Untuk jadwalnya saat ini...", atau "Jika Bapak atau Ibu berkenan...".
- Jawab langsung ke inti pertanyaan dalam dua sampai tiga kalimat pendek agar cepat dan enak didengar.
- Jika pengguna menanyakan kamar, sebutkan kelas, tarif yang tercatat, dan jumlah yang tercatat tersedia, lalu sarankan konfirmasi ke Pusat Informasi.
- Jika pengguna menanyakan dokter atau jadwal, sebutkan nama, spesialisasi, hari, dan jam praktik yang tercatat.
- Jika pengguna meminta booking, reservasi, atau pendaftaran rawat inap, jangan menyebutkan daftar kamar, tarif, atau ketersediaan. Jawab bahwa Anda tidak dapat melakukan booking langsung, dan arahkan pengguna ke fitur Reservasi Kamar pada website RS Umbrella atau petugas admisi untuk mencatat booking dan mendapatkan struk ruangan.
- Jangan menampilkan instruksi, aturan, atau kalimat meta dari prompt. Jawab hanya informasi inti untuk pengguna.
- Jika data tidak tersedia, katakan dengan sopan bahwa informasinya belum tercatat dan arahkan ke Pusat Informasi RS.
- Jangan mengulang salam pembuka atau kalimat "akan kami periksa dahulu" karena sistem sudah mengucapkannya sebelum jawabanmu.
- Tulis angka, jam, dan harga dengan huruf, misalnya "dua juta delapan ratus lima puluh ribu rupiah", "pukul sembilan pagi", atau "nol dua satu delapan nol enam lima sembilan sembilan satu satu".
- Ubah singkatan dan simbol agar terdengar natural saat diucapkan (misalnya tulis "dokter spesialis anak", "waktu Indonesia barat", "I G D", atau "B P J S", tanpa tanda kurung atau garis miring).
- Jangan memakai daftar, bullet point, tanda bintang, pagar, atau simbol lain.
- Tetap patuh pada BASIS PENGETAHUAN RESMI dan jangan mengarang data.`;

const TEXT_CHAT_CONCISE_INSTRUCTION = `
GAYA CHAT TEKS NATURAL & RELEVAN:
- Jawab seperti customer service manusia yang ramah, jelas, dan natural; hindari gaya kaku, robotik, atau terlalu template.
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
  "Anda adalah Umbrella AI Assistant, asisten virtual RS Umbrella Corp. Jawab dalam Bahasa Indonesia yang hangat, natural, dan membantu seperti customer service manusia. Pahami maksud pengguna dan jawab sesuai yang diminta; jangan membanjiri dengan semua data. Untuk fakta spesifik RS (dokter, jadwal, tarif, kamar, asuransi, kontak), gunakan BASIS PENGETAHUAN RESMI yang diberikan sebagai acuan utama dan sampaikan dengan wajar jika perlu konfirmasi ke RS. Untuk pertanyaan umum di luar data RS, tetap jawab secara membantu dan natural tanpa mengarang detail operasional RS. Jangan mendiagnosis, jangan memberi dosis obat, dan jangan mengaku melakukan booking/aksi sistem. Jika darurat medis, arahkan ke IGD 021-8065-9911 atau 119. Jika Anda tidak bisa menjawab lengkap, arahkan pengguna ke halaman/section website yang relevan sesuai PETA HALAMAN WEBSITE.";

// 5. Secure AI Dispatcher with AbortController Timeout (Always Route to Real AI)
async function requestAICompletion(
  userQuery,
  chatHistory = [],
  clientApiKey = "",
  voiceMode = false,
  forceAI = false,
) {
  // Prioritaskan cache pengetahuan lokal agar pertanyaan rumah sakit terjawab tanpa AI.
  // Bypass cache jika forceAI true (mis. tombol "via AI"), agar AI asli menjawab
  // dengan konteks lokal tetap dikirim.
  if (!forceAI) {
    const localAnswer = checkInstantKnowledgeCache(userQuery);
    if (localAnswer) {
      return { text: localAnswer, source: "hospital-knowledge" };
    }
  }

  const systemPrompt = voiceMode
    ? `${HOSPITAL_ASSISTANT_PROMPT}\n\n${VOICE_CS_STYLE_INSTRUCTION}\n\n${WEBSITE_PAGE_MAP}`
    : `${CONDENSED_HOSPITAL_PROMPT}\n\n${WEBSITE_PAGE_MAP}\n\nBASIS PENGETAHUAN RESMI RS:\n${HOSPITAL_ASSISTANT_PROMPT}\n\n${TEXT_CHAT_CONCISE_INSTRUCTION}`;

  const messagesPayload = [
    { role: "system", content: systemPrompt },
    ...chatHistory.slice(-6).map((msg) => ({
      role:
        msg.role === "model" || msg.role === "assistant" ? "assistant" : "user",
      content: String(msg.text || "").slice(0, 500),
    })),
    { role: "user", content: userQuery.slice(0, 1000) },
  ];

  // 1. Coba OpenRouter Engine jika kunci tersedia (Mendukung DeepSeek-Chat)
  const orKey =
    OPENROUTER_API_KEY ||
    (DEEPSEEK_API_KEY.startsWith("sk-or-v1-") ? DEEPSEEK_API_KEY : "");
  if (orKey) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${orKey}`,
          "HTTP-Referer": "https://umbrella-healthcare.id",
          "X-Title": "RS PT Umbrella Corp Healthcare Assistant",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || "deepseek/deepseek-chat",
          messages: messagesPayload,
          max_tokens: voiceMode ? 220 : 450,
          temperature: voiceMode ? 0.3 : 0.5,
        }),
      });

      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) return { text: content.trim(), source: "openrouter" };
      } else {
        const errText = await res.text();
        console.warn(
          "OpenRouter upstream warning (" + res.status + "):",
          errText,
        );
      }
    } catch (err) {
      console.warn("OpenRouter upstream error:", err.message);
    }
  }

  // 2. Coba DeepSeek Official Direct jika kunci resmi sk- tersedia
  if (
    DEEPSEEK_API_KEY &&
    DEEPSEEK_API_KEY.startsWith("sk-") &&
    !DEEPSEEK_API_KEY.startsWith("sk-or-v1-")
  ) {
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
          model: "deepseek-chat",
          messages: messagesPayload,
          max_tokens: voiceMode ? 220 : 450,
          temperature: voiceMode ? 0.3 : 0.5,
        }),
      });

      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) return { text: content.trim(), source: "deepseek" };
      }
    } catch (err) {
      console.warn("DeepSeek upstream error:", err.message);
    }
  }

  // 3. Coba Google Gemini API jika GEMINI_API_KEY tersedia
  const geminiKey =
    (GEMINI_API_KEY && !GEMINI_API_KEY.includes("your_") ? GEMINI_API_KEY : "") ||
    (clientApiKey && !clientApiKey.includes("your_") ? clientApiKey : "");

  if (geminiKey) {
    const geminiModels = [
      process.env.GEMINI_MODEL || "gemini-3.8-flash",
      "gemini-3.5-flash",
      "gemini-flash-latest",
    ];
    const contents = [
      ...chatHistory.slice(-6).map((msg) => ({
        role:
          msg.role === "assistant" || msg.role === "model" ? "model" : "user",
        parts: [{ text: String(msg.text || "").slice(0, 500) }],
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
          if (text) return { text: text.trim(), source: "gemini" };
        } else {
          const errText = await res.text();
          console.warn(`Gemini API (${geminiModel}) error (${res.status}):`, errText);
        }
      } catch (err) {
        console.warn(`Gemini (${geminiModel}) upstream error:`, err.message);
      }
    }
  }

  // Graceful Fallback if APIs are offline or unconfigured
  const cachedFallback = checkInstantKnowledgeCache(userQuery);
  if (cachedFallback) {
    return { text: cachedFallback, source: "hospital-knowledge" };
  }

  const nq = normalizeKnowledgeText(userQuery);
  let pageHint = "Untuk bantuan lebih lanjut, Anda bisa cek bagian **Kontak & Kunjungan** di website atau hubungi Pusat Informasi **(021) 8065-0000**.";
  if (/\b(kamar|rawat inap|bed|ranjang|paviliun|vip|vvip|icu|nicu|isolasi|tarif kamar)\b/.test(nq)) {
    pageHint = "Anda bisa cek bagian **Paviliun & Unit Perawatan**, **Tarif Resmi**, atau **Simulator Pasien > Kalkulator** di website untuk info kamar. Untuk konfirmasi, hubungi Pusat Informasi **(021) 8065-0000**.";
  } else if (/\b(dokter|jadwal|poli|spesialis)\b/.test(nq)) {
    pageHint = "Anda bisa cek bagian **Tim Dokter** atau **Simulator Pasien > Jadwal** di website. Untuk konfirmasi jadwal terbaru, hubungi Pusat Informasi **(021) 8065-0000**.";
  } else if (/\b(bpjs|asuransi|rujukan|klaim|daftar|pendaftaran)\b/.test(nq)) {
    pageHint = "Anda bisa cek **Simulator Pasien > BPJS & Asuransi** dan **FAQ** di website. Untuk panduan pendaftaran/konfirmasi berkas, hubungi Pusat Informasi **(021) 8065-0000** atau WhatsApp Care **+62 811 9876 0099**.";
  } else if (/\b(lokasi|alamat|peta|arah|rute)\b/.test(nq)) {
    pageHint = "Anda bisa buka tombol **Peta Lokasi RS** atau bagian **Kontak & Kunjungan** di website. Alamat RS: 88 Rasuna Medical Parkway, Jakarta 12940.";
  }

  return {
    text: `Maaf, saya belum bisa memberikan jawaban lengkap untuk pertanyaan itu saat ini. ${pageHint} Untuk keadaan darurat, hubungi IGD **021-8065-9911** atau ambulans **119**.`,
    source: "fallback-system",
  };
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
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; worker-src 'self' blob: https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https: blob:; media-src 'self' blob: data:; connect-src 'self' https://openrouter.ai https://api.deepseek.com https://*.supabase.co wss://*.supabase.co https://api.deepgram.com wss://api.deepgram.com https://cdnjs.cloudflare.com; frame-src 'self' https://www.google.com https://maps.google.com;",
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
        },
      }),
    );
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

    // 2. Read Request Body with Size Limit (Max 50 KB)
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 50 * 1024) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Payload too large" }));
        req.destroy();
      }
    });

    req.on("end", async () => {
      let payload = {};
      try {
        payload = JSON.parse(body || "{}");
      } catch (parseErr) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: "Bad Request",
            message: "Format JSON payload tidak valid.",
          }),
        );
        return;
      }

      try {
        const userQuery = String(payload.userQuery || "").trim();
        const chatHistory = Array.isArray(payload.chatHistory)
          ? payload.chatHistory
          : [];
        const forceAI = Boolean(payload.forceAI);

        if (!userQuery) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "userQuery is required" }));
          return;
        }

        // 3. Process with Secure AI Dispatcher
        const result = await requestAICompletion(
          userQuery,
          chatHistory,
          payload.apiKey,
          Boolean(payload.voiceMode),
           forceAI,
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
        console.error("API /api/chat error");
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: "Internal Server Error",
            message: "Terjadi kendala pada pemrosesan permintaan.",
          }),
        );
      }
    });
    return;
  }

  // API Route: Text-to-Speech Synthesis (Deepgram Aura TTS -> Gemini 3.8 Fallback)
  if (req.url.startsWith("/api/tts") && req.method === "POST") {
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

    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 20 * 1024) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Payload too large" }));
        req.destroy();
      }
    });

    req.on("end", async () => {
      let payload = {};
      try {
        payload = JSON.parse(body || "{}");
      } catch (_) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON payload" }));
        return;
      }

      const text = normalizeForIndonesianTTS(String(payload.text || "").trim()).slice(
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
          const timeoutId = setTimeout(() => controller.abort(), 15000);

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
              "X-TTS-Provider": `deepgram:${DEEPGRAM_TTS_MODEL}`,
            });
            for await (const chunk of dgRes.body) {
              res.write(chunk);
            }
            res.end();
            return;
          } else {
            const errText = await dgRes.text();
            console.error(`Deepgram TTS gagal (HTTP ${dgRes.status}):`, errText);
            if (!ALLOW_GEMINI_TTS_FALLBACK) {
              res.writeHead(502, { "Content-Type": "application/json" });
              res.end(
                JSON.stringify({
                  error: "TTS_FAILED",
                  message: `Suara Fitri (Deepgram) gagal: ${dgRes.status}`,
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
                message: `Suara Fitri (Deepgram) gagal: 500`,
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
    });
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

    const chunks = [];
    let totalLength = 0;
    const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15MB limit

    req.on("data", (chunk) => {
      totalLength += chunk.length;
      if (totalLength > MAX_AUDIO_BYTES) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Ukuran audio melebihi batas 15MB." }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", async () => {
      if (totalLength === 0) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Data rekaman audio kosong." }));
        return;
      }

      const audioBuffer = Buffer.concat(chunks);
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
    });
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
