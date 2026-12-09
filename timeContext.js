const DEFAULT_TIMEZONE = "Asia/Jakarta";

const WEEKDAY_ID = {
  Sunday: "Minggu",
  Monday: "Senin",
  Tuesday: "Selasa",
  Wednesday: "Rabu",
  Thursday: "Kamis",
  Friday: "Jumat",
  Saturday: "Sabtu",
};

const MONTH_ID = {
  "01": "Januari",
  "02": "Februari",
  "03": "Maret",
  "04": "April",
  "05": "Mei",
  "06": "Juni",
  "07": "Juli",
  "08": "Agustus",
  "09": "September",
  "10": "Oktober",
  "11": "November",
  "12": "Desember",
};

const INDONESIAN_TZ_LABELS = {
  "Asia/Jakarta": "WIB",
  "Asia/Pontianak": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Ujung_Pandang": "WITA",
  "Asia/Jayapura": "WIT",
};

/**
 * Validasi nama zona waktu IANA; fallback ke Asia/Jakarta (WIB) jika tidak valid.
 */
export function resolveValidTimeZone(requestedTimeZone) {
  const candidate = String(requestedTimeZone || "").trim();
  if (!candidate) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * Label zona waktu singkat (WIB/WITA/WIT untuk Indonesia, atau singkatan standar IANA).
 */
export function resolveTimeZoneLabel(timeZone, date = new Date()) {
  if (INDONESIAN_TZ_LABELS[timeZone]) {
    return INDONESIAN_TZ_LABELS[timeZone];
  }
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(date);
    return parts.find((p) => p.type === "timeZoneName")?.value || timeZone;
  } catch {
    return "WIB";
  }
}

/**
 * Bagian hari dalam Bahasa Indonesia sesuai jam lokal pengguna.
 */
export function getIndonesianDayPeriod(hour) {
  if (hour >= 4 && hour < 11) return "pagi";
  if (hour >= 11 && hour < 15) return "siang";
  if (hour >= 15 && hour < 18) return "sore";
  return "malam";
}

function formatPartsInZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hourNum = Number(map.hour) % 24;
  const hourStr = String(hourNum).padStart(2, "0");
  const minuteStr = String(map.minute || "00").padStart(2, "0");
  const dayNum = String(Number(map.day || "1"));
  const weekdayId = WEEKDAY_ID[map.weekday] || map.weekday || "";
  const monthId = MONTH_ID[map.month] || map.month || "";
  return {
    hour: hourNum,
    minute: Number(minuteStr),
    hhmm: `${hourStr}:${minuteStr}`,
    dateId: `${weekdayId}, ${dayNum} ${monthId} ${map.year}`.trim(),
  };
}

/**
 * Bangun konteks waktu & zona waktu pengguna untuk disuntikkan ke system prompt AI.
 */
export function buildTimeContext(requestedTimeZone, date = new Date()) {
  const timeZone = resolveValidTimeZone(requestedTimeZone);
  const tzLabel = resolveTimeZoneLabel(timeZone, date);
  const local = formatPartsInZone(date, timeZone);
  const wib = formatPartsInZone(date, DEFAULT_TIMEZONE);
  const dayPeriod = getIndonesianDayPeriod(local.hour);
  const greeting = `Selamat ${dayPeriod}`;

  const wibNote =
    tzLabel === "WIB"
      ? ""
      : ` (waktu rumah sakit Jakarta saat ini: pukul ${wib.hhmm} WIB)`;

  const promptBlock = [
    "KONTEKS WAKTU & ZONA WAKTU REAL-TIME:",
    `- Waktu lokal pengguna saat ini: ${local.dateId}, pukul ${local.hhmm} ${tzLabel} (zona waktu: ${timeZone}, bagian hari: ${dayPeriod})${wibNote}.`,
    `- WAJIB gunakan sapaan waktu yang sesuai yaitu "${greeting}" jika menyapa pengguna. DILARANG mengucapkan "Selamat siang" jika saat ini bukan siang (${dayPeriod}).`,
    "- Jadwal dokter & poliklinik RS Umbrella menggunakan waktu Jakarta (WIB). Jika pengguna berada di luar WIB (seperti WITA/WIT), bantu sebutkan padanan jam lokalnya bila membahas jadwal.",
  ].join("\n");

  return {
    timeZone,
    tzLabel,
    hour: local.hour,
    minute: local.minute,
    formattedTime: `${local.hhmm} ${tzLabel}`,
    formattedDate: local.dateId,
    wibTime: `${wib.hhmm} WIB`,
    dayPeriod,
    greeting,
    promptBlock,
  };
}
