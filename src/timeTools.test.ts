import { expect, test } from "vitest";
import { parseTime, calculate, schedule, IST, pipelineTime } from "./timeTools";

test("quick UTC clock accepts AM/PM and explicit zones", () => {
  const india = (time: string) =>
    pipelineTime(time, "2026-12-31", "UTC")
      .instant.setZone(IST)
      .toFormat("yyyy-MM-dd HH:mm:ss.SSS");
  expect(india("9:15")).toBe("2026-12-31 14:45:00.000");
  expect(india("6:30 PM UTC")).toBe("2027-01-01 00:00:00.000");
  expect(india("12:15 am IST")).toBe("2026-12-31 00:15:00.000");
  expect(india("2026-01-01T23:45:01.1234567Z")).toBe("2026-01-02 05:15:01.123");
  expect(india("2026-01-01T14:15:01+05:30")).toBe("2026-01-01 14:15:01.000");
  expect(() => india("24:01")).toThrow();
  expect(() => india("13:15 pm")).toThrow();
});

test("India conversion rolls into next year and back", () => {
  const d = parseTime("2026-12-31T20:00", "UTC");
  expect(d.setZone(IST).toISO()).toBe("2027-01-01T01:30:00.000+05:30");
  expect(parseTime("2027-01-01T01:30", IST).toMillis()).toBe(d.toMillis());
});
test("epoch unit and negative fractional seconds", () => {
  expect(parseTime("-1.002", "seconds").toMillis()).toBe(-1002);
  expect(parseTime("123", "milliseconds").toMillis()).toBe(123);
  expect(() => parseTime("", "seconds")).toThrow();
});
test("reject impossible and ambiguous local times", () => {
  for (const s of ["2026-03-08T02:30", "2026-11-01T01:10", "2026-02-29T10:00"])
    expect(() => parseTime(s, "America/New_York")).toThrow();
});
test("elapsed and calendar days across daylight savings differ", () => {
  const start = parseTime("2026-03-07T14:00", "America/New_York");
  const end = calculate(start, 1, "days");
  expect(end.diff(start, "hours").hours).toBe(23);
  expect(calculate(end, -1, "days").toMillis()).toBe(start.toMillis());
});
const from = new Date("2026-12-25T00:00:00Z");
test("weekday run in India", () => {
  const { runs, description } = schedule("0 9 * * MON-FRI", false, IST, from);
  expect(runs).toHaveLength(10);
  expect(runs[0].toISOString()).toBe("2026-12-25T03:30:00.000Z");
  expect(description).toMatch(/Monday/i);
});
test("Quartz numeric 2 means Monday and supports explicit year", () => {
  const { runs } = schedule("15 0 9 ? * 2 2026", true, "UTC", from);
  expect(runs.map((d) => d.toISOString())).toEqual([
    "2026-12-28T09:00:15.000Z",
  ]);
});
test.each([
  "0 0 * * 5L",
  "66 * * * *",
  "* * * *",
  "* * * * * *",
  "0 0 31 2 *",
  "*/0 * * * *",
  "0 0 ? * *",
])("reject invalid standard %s", (s) => {
  expect(() => schedule(s, false, "UTC", from)).toThrow();
});
test("Quartz requires one unspecified day field", () => {
  expect(() => schedule("0 0 9 * * *", true, "UTC", from)).toThrow();
});
