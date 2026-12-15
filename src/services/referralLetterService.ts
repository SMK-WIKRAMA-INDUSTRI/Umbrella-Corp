export interface ReferralLetterData {
  nomorRujukan: string;
  tanggalRujukan: string;
  faskesPerujuk: string;
  dokterPerujuk: string;
  namaPasien: string;
  nik: string;
  tanggalLahir: string;
  jenisKelamin: string;
  alamat: string;
  noBpjs: string;
  diagnosa: string;
  poliTujuan: string;
  dokterTujuan: string;
  alasanRujukan: string;
  catatan: string;
  fileName: string;
  uploadedAt: string;
  rawText: string;
}

const STORAGE_KEY = 'rsu_referral_letter';

const clean = (v: string | undefined | null) => (v || '').trim();

const pick = (text: string, patterns: RegExp[]): string => {
  for (const p of patterns) {
    const m = text.match(p);
    if (m && m[1]) return clean(m[1]);
  }
  return '';
};

export const parseReferralText = (text: string, fileName: string): ReferralLetterData => {
  const t = (text || '').replace(/\r/g, '');

  const nomorRujukan = pick(t, [
    /(?:nomor\s*rujukan|no\.?\s*rujukan|no\.?\s*surat)\s*[:\-]\s*(.+)/i,
  ]);
  const tanggalRujukan = pick(t, [
    /(?:tanggal\s*rujukan|tgl\.?\s*rujukan|tanggal\s*surat)\s*[:\-]\s*(.+)/i,
  ]);
  const faskesPerujuk = pick(t, [
    /(?:^|\n)\s*(?:faskes\s*perujuk|faskes\s*asal|asal\s*rujukan|dari\s*faskes|rs\s*perujuk|rumah\s*sakit\s*perujuk)\s*[:\-]\s*(.+)/i,
  ]);
  const dokterPerujuk = pick(t, [
    /(?:dokter\s*perujuk|dokter\s*pengirim|dpjp\s*perujuk)\s*[:\-]\s*(.+)/i,
  ]);
  const namaPasien = pick(t, [
    /(?:^|\n)\s*nama\s*pasien\s*[:\-]\s*(.+)/i,
    /(?:^|\n)\s*nama\s*lengkap\s*[:\-]\s*(.+)/i,
    /(?:^|\n)\s*nama\s*[:\-]\s*(.+)/i,
  ]);
  const nik = pick(t, [
    /(?:nik|no\.?\s*ktp|nomor\s*ktp)\s*[:\-]\s*(.+)/i,
  ]);
  const tanggalLahir = pick(t, [
    /(?:tanggal\s*lahir|tgl\.?\s*lahir|ttl)\s*[:\-]\s*(.+)/i,
  ]);
  const jenisKelamin = pick(t, [
    /(?:jenis\s*kelamin|kelamin|jk)\s*[:\-]\s*(.+)/i,
  ]);
  const alamat = pick(t, [
    /(?:alamat)\s*[:\-]\s*(.+)/i,
  ]);
  const noBpjs = pick(t, [
    /(?:no\.?\s*bpjs|nomor\s*bpjs|no\.?\s*kartu\s*bpjs|no\.?\s*peserta)\s*[:\-]\s*(.+)/i,
  ]);
  const diagnosa = pick(t, [
    /(?:diagnosa|diagnosis|keluhan\s*utama|keluhan)\s*[:\-]\s*(.+)/i,
  ]);
  const poliTujuan = pick(t, [
    /(?:poli\s*tujuan|tujuan\s*rujukan|poliklinik\s*tujuan|rujuk\s*ke)\s*[:\-]\s*(.+)/i,
  ]);
  const dokterTujuan = pick(t, [
    /(?:dokter\s*tujuan|dpjp\s*tujuan)\s*[:\-]\s*(.+)/i,
  ]);
  const alasanRujukan = pick(t, [
    /(?:alasan\s*rujukan|alasan\s*dirujuk)\s*[:\-]\s*(.+)/i,
  ]);
  const catatan = pick(t, [
    /(?:catatan|catatan\s*tambahan|keterangan)\s*[:\-]\s*(.+)/i,
  ]);

  return {
    nomorRujukan,
    tanggalRujukan,
    faskesPerujuk,
    dokterPerujuk,
    namaPasien,
    nik,
    tanggalLahir,
    jenisKelamin,
    alamat,
    noBpjs,
    diagnosa,
    poliTujuan,
    dokterTujuan,
    alasanRujukan,
    catatan,
    fileName,
    uploadedAt: new Date().toISOString(),
    rawText: clean(t),
  };
};

export const saveReferralLetter = (data: ReferralLetterData) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
};

export const loadReferralLetter = (): ReferralLetterData | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ReferralLetterData;
  } catch {
    return null;
  }
};

export const clearReferralLetter = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
};

export const hasReferralContent = (data: ReferralLetterData | null | undefined): boolean => {
  if (!data) return false;
  // Consider it valid if we at least have a file name + some text, or any key field
  return Boolean(
    data.rawText ||
      data.nomorRujukan ||
      data.namaPasien ||
      data.diagnosa ||
      data.poliTujuan ||
      data.fileName
  );
};
