import { Cron } from "croner";
import { DateTime } from "luxon";

export const IST = "Asia/Kolkata";

// Bare clock times use the selected date. Explicit log offsets take precedence.
export function pipelineTime(raw: string, day: string, zone: string) {
  const match = raw
    .trim()
    .match(
      /^(?:(\d{4}-\d\d-\d\d)[T ])?(\d{1,2}):(\d\d)(?::(\d\d)(?:\.(\d{1,9}))?)?\s*(am|pm)?\s*(Z|UTC|IST|[+-](?:0\d|1\d|2[0-3]):?[0-5]\d)?$/i,
    );
  if (!match)
    throw Error("Enter a time like 14:30, 2:30 PM or a full ISO timestamp.");
  const [, date, h, m, s = "00", fraction = "", period, suffix] = match;
  let hour = Number(h);
  if (period) {
    if (hour < 1 || hour > 12) throw Error("Use hours 1 to 12 with AM or PM.");
    hour = (hour % 12) + (period.toLowerCase() === "pm" ? 12 : 0);
  }
  const iso =
    (date || day) +
    "T" +
    String(hour).padStart(2, "0") +
    ":" +
    m +
    ":" +
    s +
    "." +
    fraction.padEnd(3, "0").slice(0, 3);
  const tag = suffix?.toUpperCase();
  const source =
    tag === "IST"
      ? IST
      : tag === "UTC" || tag === "Z"
        ? "UTC"
        : tag
          ? "UTC" + tag
          : zone;
  return {
    instant: parseTime(iso, source),
    fixedDate: !!date,
    fixedZone: !!suffix,
  };
}

export function parseTime(text: string, zone: string) {
  const input = text.trim();
  if (zone === "seconds" || zone === "milliseconds") {
    const seconds = zone === "seconds";
    if (!(seconds ? /^-?\d+(\.\d{1,3})?$/ : /^-?\d+$/).test(input))
      throw new Error(
        "Enter Unix " + zone + " with millisecond precision or coarser.",
      );
    const d = DateTime.fromMillis(
      Math.round(Number(input) * (seconds ? 1000 : 1)),
      { zone: "UTC" },
    );
    if (!d.isValid) throw new Error("Epoch outside the supported range.");
    return d;
  }
  const iso = input.replace(" ", "T");
  const d = DateTime.fromISO(iso, { zone });
  if (
    !/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d{1,3})?)?)?$/.test(iso) ||
    !d.isValid ||
    !d.toFormat("yyyy-MM-dd'T'HH:mm:ss.SSS").startsWith(iso)
  )
    throw new Error("Enter a valid local date and time in this zone.");
  if (d.getPossibleOffsets().length > 1)
    throw new Error(
      "This local time occurs twice. Use UTC to specify the instant.",
    );
  return d;
}

export function calculate(start: DateTime, amount: number, unit: string) {
  if (!Number.isSafeInteger(amount)) throw new Error("Enter a whole number.");
  const result = start.plus({ [unit]: amount });
  if (!result.isValid) throw new Error("Result outside the supported range.");
  return result;
}

export function schedule(
  text: string,
  quartz: boolean,
  zone: string,
  from: Date,
) {
  const fields = text.trim().toUpperCase().split(/\s+/);
  if (text.length > 160 || !/^[\dA-Z*?,/# -]+$/.test(fields.join(" ")))
    throw new Error("Check the expression for unsupported characters.");
  if (quartz) {
    if (![6, 7].includes(fields.length))
      throw new Error("Quartz uses 6 fields and an optional year.");
    if (
      (fields[3] === "?") === (fields[5] === "?") ||
      text.split("?").length !== 2
    )
      throw new Error("Use ? for either day of month or day of week.");
  } else if (
    fields.length !== 5 ||
    fields[4].includes("L") ||
    /[?#]/.test(text) ||
    fields.slice(0, 3).some((s) => /[A-Z]/.test(s))
  ) {
    throw new Error("Use 5 standard fields without Quartz modifiers.");
  }
  const job = new Cron(fields.join(" "), {
    timezone: zone,
    mode: quartz ? "6-or-7-parts" : "5-part",
    alternativeWeekdays: quartz,
    legacyMode: !quartz,
  });
  const runs = job.nextRuns(10, from);
  if (!runs.length)
    throw new Error("No future runs. Check the day, month and year.");
  return { runs, description: job.describe() ?? "Valid schedule" };
}
