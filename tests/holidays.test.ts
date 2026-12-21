import assert from "node:assert/strict";
import { test } from "node:test";
import { bishkekLocalToDate, dateToBishkekLocal, formatBishkek, holidayState, isHolidayActive, isHolidayPreset } from "../lib/holidays";

const window = { enabled: true, startsAt: new Date("2026-12-19T18:00:00Z"), endsAt: new Date("2027-01-10T18:00:00Z") };

test("window is half-open [start, end)", () => {
  assert.equal(isHolidayActive(window, new Date("2026-12-19T17:59:59Z")), false);
  assert.equal(isHolidayActive(window, new Date("2026-12-19T18:00:00Z")), true);
  assert.equal(isHolidayActive(window, new Date("2027-01-10T17:59:59Z")), true);
  assert.equal(isHolidayActive(window, new Date("2027-01-10T18:00:00Z")), false);
});

test("manual switch-off wins inside the period", () => {
  const now = new Date("2026-12-25T00:00:00Z");
  assert.equal(isHolidayActive({ ...window, enabled: false }, now), false);
  assert.equal(holidayState({ ...window, enabled: false }, now), "off");
  assert.equal(holidayState(window, now), "active");
  assert.equal(holidayState(window, new Date("2026-12-01T00:00:00Z")), "scheduled");
  assert.equal(holidayState(window, new Date("2027-02-01T00:00:00Z")), "ended");
});

test("Bishkek local time is UTC+6", () => {
  assert.equal(bishkekLocalToDate("2026-12-20T00:00")?.toISOString(), "2026-12-19T18:00:00.000Z");
  assert.equal(dateToBishkekLocal(new Date("2026-12-19T18:00:00Z")), "2026-12-20T00:00");
  assert.equal(formatBishkek(new Date("2026-12-19T18:00:00Z")), "20.12.2026 00:00");
});

test("impossible or malformed local dates are rejected", () => {
  for (const bad of ["", "2026-02-30T10:00", "2026-13-01T10:00", "2026-12-20 10:00", "2026-12-20T25:00", "x"]) {
    assert.equal(bishkekLocalToDate(bad), null, bad);
  }
});

test("only known presets are accepted", () => {
  assert.equal(isHolidayPreset("new-year"), true);
  assert.equal(isHolidayPreset("<script>"), false);
  assert.equal(isHolidayPreset(undefined), false);
});
