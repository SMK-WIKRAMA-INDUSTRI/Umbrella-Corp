import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveValidTimeZone,
  resolveTimeZoneLabel,
  getIndonesianDayPeriod,
  buildTimeContext,
} from "../timeContext.js";

test("memetakan zona waktu Indonesia ke WIB, WITA, WIT", () => {
  assert.equal(resolveTimeZoneLabel("Asia/Jakarta"), "WIB");
  assert.equal(resolveTimeZoneLabel("Asia/Pontianak"), "WIB");
  assert.equal(resolveTimeZoneLabel("Asia/Makassar"), "WITA");
  assert.equal(resolveTimeZoneLabel("Asia/Jayapura"), "WIT");
  assert.equal(resolveValidTimeZone("Zona/Ngaco"), "Asia/Jakarta");
});

test("menentukan bagian hari pagi, siang, sore, malam secara akurat", () => {
  assert.equal(getIndonesianDayPeriod(0), "malam");
  assert.equal(getIndonesianDayPeriod(3), "malam");
  assert.equal(getIndonesianDayPeriod(4), "pagi");
  assert.equal(getIndonesianDayPeriod(10), "pagi");
  assert.equal(getIndonesianDayPeriod(11), "siang");
  assert.equal(getIndonesianDayPeriod(14), "siang");
  assert.equal(getIndonesianDayPeriod(15), "sore");
  assert.equal(getIndonesianDayPeriod(17), "sore");
  assert.equal(getIndonesianDayPeriod(18), "malam");
  assert.equal(getIndonesianDayPeriod(23), "malam");
});

test("buildTimeContext memformat perbedaan WIB, WITA, dan WIT dari waktu UTC yang sama", () => {
  // 2026-12-09T17:05:00Z = 2026-12-10 00:05 WIB / 01:05 WITA / 02:05 WIT
  const fixedDate = new Date("2026-12-09T17:05:00Z");

  const wib = buildTimeContext("Asia/Jakarta", fixedDate);
  assert.equal(wib.tzLabel, "WIB");
  assert.equal(wib.formattedTime, "00:05 WIB");
  assert.equal(wib.greeting, "Selamat malam");

  const wita = buildTimeContext("Asia/Makassar", fixedDate);
  assert.equal(wita.tzLabel, "WITA");
  assert.equal(wita.formattedTime, "01:05 WITA");
  assert.equal(wita.greeting, "Selamat malam");
  assert.match(wita.promptBlock, /00:05 WIB/);

  // 2026-12-10T02:00:00Z = 09:00 WIB (pagi) & 11:00 WIT (siang)
  const splitDate = new Date("2026-12-10T02:00:00Z");
  assert.equal(buildTimeContext("Asia/Jakarta", splitDate).greeting, "Selamat pagi");
  assert.equal(buildTimeContext("Asia/Jayapura", splitDate).greeting, "Selamat siang");
});
