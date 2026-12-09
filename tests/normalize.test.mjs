import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForIndonesianTTS } from '../normalizeForIndonesianTTS.js';

test('menghapus markdown dan emoji', () => {
  const out = normalizeForIndonesianTTS('Halo **Fitri** #RS\n- item ⭐');
  assert.ok(!out.includes('*'));
  assert.ok(!out.includes('#'));
  assert.ok(!out.includes('⭐'));
});

test('jam 08.00 -> pukul delapan', () => {
  const out = normalizeForIndonesianTTS('Jam 08.00');
  assert.match(out, /pukul delapan/);
});

test('nomor telepon dibaca per digit', () => {
  const out = normalizeForIndonesianTTS('Hubungi 08123456789');
  assert.match(out, /nol delapan satu/);
});

test('menghapus catatan nada suara dalam kurung dan tanda kutip', () => {
  const out = normalizeForIndonesianTTS(
    '*"Halo, selamat siang! Ada yang bisa saya bantu?"** 😊 *(Nada suara hangat dan responsif, jeda sejenak menunggu respon Anda)*',
  );
  assert.equal(out, 'Halo, selamat siang! Ada yang bisa saya bantu?');
});

test('naturalisasi gelar dokter, rupiah, dan garis miring', () => {
  const out = normalizeForIndonesianTTS('Bapak/Ibu bisa ke dr. Rina, tarif Rp 150.000');
  assert.match(out, /Bapak atau Ibu/);
  assert.match(out, /dokter Rina/);
  assert.match(out, /seratus lima puluh ribu rupiah/);
});