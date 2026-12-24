import { useState, useMemo } from "react";
import { DateTime as DT } from "luxon";
import { Panel } from "./ui";
import { IST, calculate, parseTime, schedule, pipelineTime } from "./timeTools";
import { ArrowLeftRight } from "lucide-react";
import "./time.css";

const zones = [
  ...new Set([
    "UTC",
    IST,
    DT.local().zoneName,
    ...Intl.supportedValuesOf("timeZone"),
  ]),
];
const local = (d: DT) => d.toFormat("yyyy-MM-dd'T'HH:mm:ss.SSS");
const display = (d: DT) => d.toFormat("yyyy-MM-dd HH:mm:ss.SSS ZZ");

function Zone({
  zone,
  change,
  label = "Time zone",
}: {
  zone: string;
  change: (z: string) => void;
  label?: string;
}) {
  return (
    <label>
      {label}
      <select value={zone} onChange={(e) => change(e.target.value)}>
        {(zones.includes(zone) ? zones : [zone, ...zones]).map((z) => (
          <option key={z} value={z}>
            {z === IST ? "IST · India" : z.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </label>
  );
}

function rows(d: DT, zone: string) {
  const list = [
    ["UTC", display(d.toUTC())],
    ["IST · India", display(d.setZone(IST))],
    ["ISO 8601", d.toUTC().toISO() ?? ""],
    ["Unix seconds", String(d.toSeconds())],
    ["Unix milliseconds", String(d.toMillis())],
  ];
  if (zone !== IST && zone !== "UTC")
    list.unshift([zone, display(d.setZone(zone))]);
  return list;
}

const clock = (d: DT) =>
  d.toFormat(d.millisecond ? "HH:mm:ss.SSS" : d.second ? "HH:mm:ss" : "HH:mm");
function QuickTime() {
  const [from, setFrom] = useState("UTC");
  const [to, setTo] = useState(IST);
  const [day, setDay] = useState(() => DT.utc().toISODate()!);
  const [raw, setRaw] = useState(() => DT.utc().toFormat("HH:mm"));
  let parsed: ReturnType<typeof pipelineTime> | undefined;
  let error = "";
  try {
    parsed = pipelineTime(raw, day, from);
  } catch (e) {
    error = (e as Error).message;
  }
  const start = parsed?.instant;
  const target = start?.setZone(to);
  const difference =
    start && target
      ? Math.round(
          target
            .startOf("day")
            .toUTC(0, { keepLocalTime: true })
            .diff(
              start.startOf("day").toUTC(0, { keepLocalTime: true }),
              "days",
            ).days,
        )
      : 0;
  const label = to === IST ? "IST" : to.replaceAll("_", " ");
  function fill(d: DT) {
    setRaw(clock(d));
    setDay(d.toISODate()!);
  }
  return (
    <div className="panes">
      <Panel title="From" value={raw} onChange={setRaw}>
        <div className="time-body">
          <label>
            Time or pipeline timestamp
            <input
              className="quick-input"
              value={raw}
              placeholder="14:30 or 2:30 PM"
              onFocus={(e) => e.target.select()}
              onChange={(e) => setRaw(e.target.value)}
              spellCheck={false}
            />
          </label>
          {parsed?.fixedZone ? (
            <div className="time-value">
              Time zone from timestamp<strong>{start?.zoneName}</strong>
            </div>
          ) : (
            <Zone zone={from} change={setFrom} label="From time zone" />
          )}
          {parsed?.fixedDate ? (
            <div className="time-value">
              Date from timestamp
              <strong>{start?.toFormat("ccc, dd LLL yyyy")}</strong>
            </div>
          ) : (
            <label>
              Date
              <input
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
          )}
          <div className="actions">
            <button onClick={() => fill(DT.now().setZone(from))}>Now</button>
            <button
              disabled={!target}
              onClick={() => {
                if (target && start) {
                  setTo(start.zoneName || "UTC");
                  setFrom(to);
                  fill(target);
                }
              }}
            >
              <ArrowLeftRight />
              Swap zones
            </button>
          </div>
          <small>
            Paste an Azure pipeline timestamp such as 2026-12-31T20:15:00Z. The
            Z means UTC.
          </small>
        </div>
      </Panel>
      <Panel
        title="To"
        value={
          target
            ? target.toFormat("yyyy-MM-dd ") +
              clock(target) +
              " " +
              label +
              " (" +
              target.toFormat("ZZ") +
              ")"
            : ""
        }
      >
        <div className="time-body">
          <Zone zone={to} change={setTo} label="To time zone" />
          <div aria-live="polite">
            {target && start ? (
              <div className="quick-result">
                <span>
                  {label} · UTC{target.toFormat("ZZ")}
                </span>
                <strong>{clock(target)}</strong>
                <span>{target.toFormat("h:mm:ss a")}</span>
                <b>{target.toFormat("ccc, dd LLL yyyy")}</b>
                <span>
                  {difference === 0
                    ? "Same day"
                    : difference === 1
                      ? "Next day"
                      : difference === -1
                        ? "Previous day"
                        : difference + " days"}
                </span>
              </div>
            ) : (
              <p className={raw ? "error" : ""}>
                {raw ? error : "Enter a time to see the conversion."}
              </p>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}

export function DateTime() {
  const [mode, setMode] = useState("Quick time");
  const [zone, setZone] = useState("UTC");
  const [unit, setUnit] = useState("seconds");
  const [date, setDate] = useState(() => local(DT.utc()));
  const [epoch, setEpoch] = useState(() => String(DT.utc().toSeconds()));
  const [end, setEnd] = useState(() => local(DT.utc().plus({ days: 1 })));
  const [amount, setAmount] = useState("1");
  const [span, setSpan] = useState("days");
  const [sign, setSign] = useState("Add");
  const unix = mode === "Unix epoch";
  const diff = mode === "Difference";
  const shift = mode === "Add / subtract";
  let output: string[][] = [];
  let error = "";
  try {
    const start = unix ? parseTime(epoch, unit) : parseTime(date, zone);
    if (diff) {
      const ms = parseTime(end, zone).toMillis() - start.toMillis();
      const duration = DT.fromMillis(Math.abs(ms), { zone: "UTC" });
      output = [
        [
          "Elapsed (end − start)",
          (ms < 0 ? "−" : "") +
            Math.floor(Math.abs(ms) / 86400000) +
            "d " +
            duration.toFormat("HH:mm:ss.SSS"),
        ],
        ["Total days", String(ms / 86400000)],
        ["Total hours", String(ms / 3600000)],
        ["Total minutes", String(ms / 60000)],
        ["Total seconds", String(ms / 1000)],
        ["Total milliseconds", String(ms)],
      ];
    } else {
      const d = shift
        ? calculate(
            start,
            amount ? Number(amount) * (sign === "Add" ? 1 : -1) : NaN,
            span,
          )
        : start;
      output = rows(d, zone);
    }
  } catch (e) {
    error = String(e instanceof Error ? e.message : e);
  }
  function now() {
    const d = DT.now().setZone(zone);
    if (unix)
      setEpoch(String(unit === "seconds" ? d.toSeconds() : d.toMillis()));
    else setDate(local(d));
  }
  return (
    <>
      <div className="toolbar">
        {[
          "Quick time",
          "Convert",
          "Unix epoch",
          "Difference",
          "Add / subtract",
        ].map((item) => (
          <button
            key={item}
            aria-pressed={mode === item}
            className={mode === item ? "primary" : ""}
            onClick={() => setMode(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div hidden={mode !== "Quick time"}>
        <QuickTime />
      </div>
      {mode !== "Quick time" && (
        <div className="panes">
          <Panel
            title={unix ? "Unix timestamp" : "Date and time"}
            value={unix ? epoch : date}
          >
            <div className="time-body">
              <Zone zone={zone} change={setZone} />
              {unix ? (
                <>
                  <label>
                    Unit
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      <option>seconds</option>
                      <option>milliseconds</option>
                    </select>
                  </label>
                  <label>
                    Unix timestamp
                    <input
                      value={epoch}
                      onChange={(e) => setEpoch(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <label>
                  {diff ? "Start" : "Local date and time"}
                  <input
                    type="datetime-local"
                    step="0.001"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
              )}
              {diff && (
                <label>
                  End
                  <input
                    type="datetime-local"
                    step="0.001"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
              )}
              {shift && (
                <div className="time-fields">
                  <label>
                    Operation
                    <select
                      value={sign}
                      onChange={(e) => setSign(e.target.value)}
                    >
                      <option>Add</option>
                      <option>Subtract</option>
                    </select>
                  </label>
                  <label>
                    Amount
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  <label>
                    Unit
                    <select
                      value={span}
                      onChange={(e) => setSpan(e.target.value)}
                    >
                      {[
                        "years",
                        "months",
                        "weeks",
                        "days",
                        "hours",
                        "minutes",
                        "seconds",
                        "milliseconds",
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <div className="actions">
                <button onClick={now}>
                  {diff ? "Start now" : "Use current time"}
                </button>
                {!unix && (
                  <button onClick={() => setZone(zone === "UTC" ? IST : "UTC")}>
                    Use {zone === "UTC" ? "IST" : "UTC"}
                  </button>
                )}
              </div>
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
            </div>
          </Panel>
          <Panel
            title={diff ? "Duration" : shift ? "Result" : "Converted time"}
            value={output.map((row) => row.join("\t")).join("\n")}
          >
            <div className="time-body">
              {output.map(([k, v]) => (
                <div key={k} className="time-value">
                  <small>{k}</small>
                  <code>{v}</code>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}

const presets = [
  "Every minute",
  "Every 15 minutes",
  "Hourly",
  "Daily",
  "Weekdays",
  "Weekly",
  "Monthly",
];
function generate(
  preset: string,
  clock: string,
  weekday: string,
  monthday: string,
  quartz: boolean,
) {
  const [hour, min] = clock.split(":").map(Number);
  const time = [min, hour].join(" ");
  const week = preset === "Weekly" || preset === "Weekdays";
  const day = week
    ? preset === "Weekly"
      ? weekday
      : "MON-FRI"
    : quartz
      ? "?"
      : "*";
  const date = preset === "Monthly" ? monthday : week && quartz ? "?" : "*";
  const frequency =
    preset === "Every minute"
      ? "* *"
      : preset === "Every 15 minutes"
        ? "*/15 *"
        : preset === "Hourly"
          ? min + " *"
          : time;
  return [quartz ? "0" : "", frequency, date, "*", day].join(" ").trim();
}
const stamp = (date: Date, zone: string) =>
  DT.fromJSDate(date, { zone }).toFormat("yyyy-MM-dd HH:mm:ss");
export function Cron() {
  const [quartz, setQuartz] = useState(false);
  const [zone, setZone] = useState(IST);
  const [preset, setPreset] = useState("Weekdays");
  const [clock, setClock] = useState("09:00");
  const [weekday, setWeekday] = useState("MON");
  const [monthday, setMonthday] = useState("1");
  const [custom, setCustom] = useState<string | null>(null);
  const [from, setFrom] = useState(() => new Date());
  const expression =
    custom ?? generate(preset, clock, weekday, monthday, quartz);
  const result = useMemo(() => {
    try {
      return schedule(expression, quartz, zone, from);
    } catch (e) {
      return { error: String(e instanceof Error ? e.message : e), runs: [] };
    }
  }, [expression, quartz, zone, from]);
  const runs = result.runs.map((d) => [stamp(d, IST), stamp(d, "UTC")]);
  return (
    <>
      <div className="toolbar">
        {[false, true].map((q) => (
          <button
            key={String(q)}
            className={q === quartz ? "primary" : ""}
            aria-pressed={q === quartz}
            onClick={() => {
              if (q !== quartz) {
                setQuartz(q);
                setCustom(null);
              }
            }}
          >
            {q ? "Quartz" : "Standard"}
          </button>
        ))}
        <button onClick={() => setFrom(new Date())}>Refresh runs</button>
      </div>
      <div className="panes">
        <Panel title="Cron expression" value={expression} onChange={setCustom}>
          <div className="time-body">
            <label>
              Expression
              <input
                className="time-cron"
                spellCheck={false}
                maxLength={160}
                value={expression}
                onChange={(e) => setCustom(e.target.value)}
              />
              <small>
                {quartz ? "Second · " : ""}Minute · Hour · Day · Month · Weekday
                {quartz ? " · [Year]" : ""}
              </small>
            </label>
            {"error" in result ? (
              <div className="error" role="alert">
                {result.error}
              </div>
            ) : (
              <div className="result">{result.description}</div>
            )}
            <Zone zone={zone} change={setZone} />
            <label>
              Schedule
              <select
                value={custom === null ? preset : "Custom"}
                onChange={(e) => {
                  setPreset(e.target.value);
                  setCustom(null);
                }}
              >
                <option disabled>Custom</option>
                {presets.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {custom === null && (
              <div className="time-fields">
                {!preset.startsWith("Every") &&
                  (preset === "Hourly" ? (
                    <label>
                      At minute
                      <select
                        value={Number(clock.slice(3))}
                        onChange={(e) =>
                          setClock(
                            clock.slice(0, 3) + e.target.value.padStart(2, "0"),
                          )
                        }
                      >
                        {Array.from({ length: 60 }, (_, i) => (
                          <option key={i}>{i}</option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label>
                      At time
                      <input
                        type="time"
                        value={clock}
                        onChange={(e) => setClock(e.target.value)}
                      />
                    </label>
                  ))}
                {preset === "Weekly" && (
                  <label>
                    Weekday
                    <select
                      value={weekday}
                      onChange={(e) => setWeekday(e.target.value)}
                    >
                      {"MON TUE WED THU FRI SAT SUN".split(" ").map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                )}
                {preset === "Monthly" && (
                  <label>
                    Day
                    <select
                      value={monthday}
                      onChange={(e) => setMonthday(e.target.value)}
                    >
                      {Array.from({ length: 31 }, (_, i) => (
                        <option key={i}>{i + 1}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
          </div>
        </Panel>
        <Panel
          title="Upcoming runs"
          value={
            runs.length
              ? ["IST\tUTC", ...runs.map((r) => r.join("\t"))].join("\n")
              : ""
          }
        >
          <div className="time-body">
            <table className="time-table">
              <thead>
                <tr>
                  <th>IST · India</th>
                  <th>UTC</th>
                </tr>
              </thead>
              <tbody>
                {runs.map(([india, utc]) => (
                  <tr key={utc}>
                    <td>{india}</td>
                    <td>{utc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}
