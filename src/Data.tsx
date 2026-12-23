import { useState, type ReactNode } from "react";
import { ArrowLeftRight } from "lucide-react";
import {
  format,
  supportedDialects,
  type KeywordCase,
  type SqlLanguage,
} from "sql-formatter";
import { Panel } from "./ui";
import {
  compactSql,
  compareJson,
  convert,
  makeList,
  parseJson,
} from "./dataTools";

function Choice({
  label,
  value,
  options,
  set,
}: {
  label: string;
  value: string;
  options: string[];
  set: (s: string) => void;
}) {
  return (
    <label>
      {label}{" "}
      <select value={value} onChange={(event) => set(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function attempt(run: () => string) {
  try {
    return { value: run(), error: "" };
  } catch (e) {
    return {
      value: "",
      error: e instanceof Error ? e.message : "Could not process this input.",
    };
  }
}

function Feedback({ error }: { error: string }) {
  return error ? (
    <div className="error" role="alert">
      {error}
    </div>
  ) : null;
}

const indents = ["2 spaces", "4 spaces", "Tab"];

export function SqlFormatter() {
  const [text, setText] = useState("");
  const [dialect, setDialect] = useState("sql");
  const [indent, setIndent] = useState(indents[0]);
  const [casing, setCasing] = useState("UPPER");
  const [output, setOutput] = useState({ value: "", error: "" });
  function run(minify: boolean) {
    setOutput(
      attempt(() => {
        if (!text.trim()) throw Error("Enter a SQL query first.");
        const result = format(text, {
          language: dialect as SqlLanguage,
          tabWidth: parseInt(indent) || 2,
          useTabs: indent === "Tab",
          keywordCase: casing.toLowerCase() as KeywordCase,
        });
        return minify ? compactSql(result) : result;
      }),
    );
  }
  return (
    <>
      <div className="toolbar">
        <Choice
          label="Dialect"
          value={dialect}
          options={supportedDialects}
          set={setDialect}
        />
        <Choice
          label="Indent"
          value={indent}
          options={indents}
          set={setIndent}
        />
        <Choice
          label="Keywords"
          value={casing}
          options={["UPPER", "lower", "Preserve"]}
          set={setCasing}
        />
      </div>
      <Feedback error={output.error} />
      <div className="panes">
        <Panel
          language="sql"
          title="SQL input"
          value={text}
          onChange={(s) => {
            setText(s);
            setOutput({ value: "", error: "" });
          }}
          placeholder="Paste a query here…"
        />
        <Panel
          language="sql"
          title="Output"
          value={output.value}
          placeholder="Formatted SQL will appear here"
        />
      </div>
      <div className="actions">
        <button className="primary" onClick={() => run(false)}>
          Format SQL
        </button>
        <button onClick={() => run(true)}>Minify</button>
        <button
          onClick={() => {
            setText(
              "select region, sum(amount) as revenue from orders where status = 'paid' group by region order by revenue desc;",
            );
            setOutput({ value: "", error: "" });
          }}
        >
          Sample
        </button>
      </div>
    </>
  );
}

export function InClause() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState("SQL IN");
  const [separator, setSeparator] = useState("Auto");
  const [trim, setTrim] = useState(true);
  const [distinct, setDistinct] = useState(true);
  const [batch, setBatch] = useState("");
  const output = attempt(() =>
    makeList(text, mode, trim, distinct, Number(batch), separator),
  );
  return (
    <>
      <div className="toolbar">
        <Choice
          label="Output"
          value={mode}
          set={setMode}
          options={[
            "SQL IN",
            "Numbers",
            "Python",
            "Single quotes",
            "Double quotes",
          ]}
        />
        <Choice
          label="Split"
          value={separator}
          set={setSeparator}
          options={["Auto", "Lines", "Commas", "Tabs"]}
        />
        <label>
          Batch size{" "}
          <input
            style={{ width: 90 }}
            type="number"
            min={0}
            placeholder="All"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={trim}
            onChange={(e) => setTrim(e.target.checked)}
          />{" "}
          Trim spaces
        </label>
        <label>
          <input
            type="checkbox"
            checked={distinct}
            onChange={(e) => setDistinct(e.target.checked)}
          />{" "}
          Remove duplicates
        </label>
      </div>
      <Feedback error={output.error} />
      <div className="panes">
        <Panel
          title="Values"
          value={text}
          onChange={setText}
          placeholder="Paste Excel cells, comma-separated values or one item per line…"
        />
        <Panel
          title={mode}
          value={output.value}
          placeholder="Your list updates as you type"
        />
      </div>
    </>
  );
}

function Branch({
  name,
  value,
  root = false,
}: {
  name: string;
  value: unknown;
  root?: boolean;
}): ReactNode {
  const [open, setOpen] = useState(root);
  if (!value || typeof value !== "object")
    return (
      <div>
        {name} · {JSON.stringify(value)}
      </div>
    );
  const entries = Object.entries(value);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary style={{ cursor: "pointer" }}>
        {name} · {Array.isArray(value) ? "Array" : "Object"} ({entries.length})
      </summary>
      {open && (
        <div style={{ paddingLeft: 20 }}>
          {entries.map(([key, item]) => (
            <Branch key={key} name={key} value={item} />
          ))}
        </div>
      )}
    </details>
  );
}

export function JsonFormatter() {
  const [text, setText] = useState("");
  const [second, setSecond] = useState("");
  const [mode, setMode] = useState("Format");
  const [indent, setIndent] = useState(indents[0]);
  const comparing = mode === "Compare";
  let parsed: unknown;
  const output = attempt(() => {
    if (!text.trim()) return "";
    parsed = parseJson(text);
    if (comparing) {
      if (!second.trim()) return "";
      try {
        return (
          compareJson(parsed, parseJson(second)) || "JSON values are identical."
        );
      } catch (error) {
        throw Error("Second input · " + String(error));
      }
    }
    return JSON.stringify(
      parsed,
      null,
      mode === "Minify" ? 0 : indent === "Tab" ? "\t" : parseInt(indent),
    );
  });
  return (
    <>
      <div className="toolbar">
        {["Format", "Minify", "Tree", "Validate", "Compare"].map((action) => (
          <button
            key={action}
            className={mode === action ? "primary" : ""}
            aria-pressed={mode === action}
            onClick={() => setMode(action)}
          >
            {action}
          </button>
        ))}
        {mode === "Format" && (
          <Choice
            label="Indent"
            value={indent}
            options={indents}
            set={setIndent}
          />
        )}
      </div>
      <Feedback error={output.error} />
      {mode === "Validate" && output.value && (
        <div className="result" role="status">
          Valid JSON
        </div>
      )}
      <div className="panes">
        <Panel
          language="json"
          title={comparing ? "Original JSON" : "JSON input"}
          value={text}
          onChange={setText}
          placeholder="Paste JSON here…"
        />
        {comparing ? (
          <Panel
            title="Second JSON"
            language="json"
            value={second}
            onChange={setSecond}
            placeholder="Paste another JSON value to compare…"
          />
        ) : (
          <Panel
            title={mode === "Tree" ? "Tree view" : "Output"}
            language="json"
            value={output.value}
            placeholder="Output appears here"
          >
            {mode === "Tree" && output.value ? (
              <div
                style={{
                  padding: 16,
                  overflow: "auto",
                  overflowWrap: "anywhere",
                  fontFamily: "monospace",
                  lineHeight: 1.9,
                }}
              >
                <Branch name="$" value={parsed} root />
              </div>
            ) : undefined}
          </Panel>
        )}
      </div>
      {comparing && output.value && (
        <pre
          className="result"
          style={{
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            maxHeight: 220,
            overflow: "auto",
          }}
        >
          {output.value}
        </pre>
      )}
    </>
  );
}

const formats = ["CSV", "TSV", "Excel", "JSON", "YAML", "Markdown"];
export function Converter() {
  const [text, setText] = useState("");
  const [from, setFrom] = useState("CSV");
  const [to, setTo] = useState("JSON");
  const [protect, setProtect] = useState(true);
  const output = attempt(() =>
    text.trim() ? convert(text, from, to, protect) : "",
  );
  return (
    <>
      <div className="toolbar">
        <Choice label="From" options={formats} value={from} set={setFrom} />
        <button
          aria-label="Swap formats and use output as input"
          title="Swap formats and use output as input"
          disabled={!!output.error}
          onClick={() => {
            setFrom(to);
            setTo(from);
            setText(output.value);
          }}
        >
          <ArrowLeftRight size={16} />
        </button>
        <Choice label="To" options={formats} value={to} set={setTo} />
        {["Excel", "CSV", "TSV"].includes(to) && (
          <label>
            <input
              type="checkbox"
              checked={protect}
              onChange={(e) => setProtect(e.target.checked)}
            />{" "}
            Escape spreadsheet formulas
          </label>
        )}
      </div>
      <Feedback error={output.error} />
      <div className="panes">
        <Panel
          title={from === "Excel" ? "Excel clipboard" : from + " input"}
          value={text}
          onChange={setText}
          language={from === "JSON" ? "json" : undefined}
          placeholder={
            ["JSON", "YAML"].includes(from)
              ? "Paste an object or array of records…"
              : "Paste your table with column headers in the first row…"
          }
        />
        <Panel
          title={to === "Excel" ? "Copy into Excel" : to + " output"}
          value={output.value}
          language={to === "JSON" ? "json" : undefined}
          placeholder="Converted data appears here"
        />
      </div>
    </>
  );
}
