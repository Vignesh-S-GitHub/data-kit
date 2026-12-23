import { useEffect, useState } from "react";
import { ArrowLeftRight, Trash2 } from "lucide-react";
import { Panel } from "./ui";
import {
  transformList,
  compareLines,
  compareSchema,
  type evaluateRegex,
  type Options,
} from "./textTools";
import { runRegex } from "./textRunner";

function Toggle({
  label,
  value,
  change,
}: {
  label: string;
  value: boolean;
  change: (value: boolean) => void;
}) {
  return (
    <label>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />{" "}
      {label}
    </label>
  );
}

function usePair() {
  const [left, setLeft] = useState(""),
    [right, setRight] = useState("");
  const [ignore, setIgnore] = useState(false);
  return {
    left,
    right,
    ignore,
    options: <Toggle label="Ignore case" value={ignore} change={setIgnore} />,
    editors: (placeholder: string) => (
      <div className="panes">
        <Panel
          title="Original"
          value={left}
          onChange={setLeft}
          placeholder={placeholder}
        />
        <Panel
          title="Modified"
          value={right}
          onChange={setRight}
          placeholder={placeholder}
        />
      </div>
    ),
    buttons: (
      <>
        <button
          onClick={() => {
            setLeft("");
            setRight("");
          }}
        >
          <Trash2 size={17} /> Clear
        </button>
        <button
          onClick={() => {
            setLeft(right);
            setRight(left);
          }}
        >
          <ArrowLeftRight size={17} /> Swap
        </button>
      </>
    ),
  };
}

export function TextCompare() {
  const p = usePair();
  const [spaces, setSpaces] = useState(false);
  const [view, setView] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<ReturnType<typeof compareLines>>([]);
  function compare() {
    try {
      const result = compareLines(p.left, p.right, p.ignore, spaces);
      if (result.length > 20000)
        throw Error("Compare up to 20,000 lines at once.");
      setRows(result);
      setView(true);
      setError("");
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <>
      <div className="toolbar">
        {view ? (
          <strong>
            {rows.filter((r) => r.changed && r.left !== undefined).length}{" "}
            removed ·{" "}
            {rows.filter((r) => r.changed && r.right !== undefined).length}{" "}
            added
          </strong>
        ) : (
          <>
            {p.options}
            <Toggle
              label="Ignore whitespace"
              value={spaces}
              change={setSpaces}
            />
          </>
        )}
      </div>
      {view ? (
        <div
          style={{
            overflow: "auto",
            maxHeight: "60vh",
            border: "1px solid #89959d66",
            borderRadius: 8,
          }}
        >
          <table
            style={{
              width: "100%",
              tableLayout: "fixed",
              borderCollapse: "collapse",
            }}
          >
            <thead>
              <tr>
                <th>Original</th>
                <th>Modified</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {(["left", "right"] as const).map((side) => (
                    <td
                      key={side}
                      style={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                        verticalAlign: "top",
                        fontFamily: "monospace",
                        padding: "4px 10px",
                        borderRight: "1px solid #89959d44",
                        background:
                          row.changed && row[side] !== undefined
                            ? side === "left"
                              ? "#ec5b562f"
                              : "#21c88730"
                            : undefined,
                      }}
                    >
                      {row.changed &&
                        row[side] !== undefined &&
                        (side === "left" ? "− " : "+ ")}
                      {row[side] || " "}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        p.editors("Paste text to compare…")
      )}
      {error && <div className="error">{error}</div>}
      <div className="actions">
        {view ? (
          <button className="primary" onClick={() => setView(false)}>
            Edit inputs
          </button>
        ) : (
          <>
            {p.buttons}
            <button
              className="primary"
              disabled={!p.left && !p.right}
              onClick={compare}
            >
              Compare
            </button>
          </>
        )}
      </div>
    </>
  );
}

export function RegexTester() {
  const [pattern, setPattern] = useState(""),
    [flags, setFlags] = useState("g"),
    [input, setInput] = useState(""),
    [replacement, setReplacement] = useState("");
  const [mode, setMode] = useState("Matches");
  const [result, setResult] = useState<ReturnType<typeof evaluateRegex>>();
  const [status, setStatus] = useState("");
  useEffect(() => {
    setResult(undefined);
    setStatus("");
    if (!pattern) return;
    let stop: (() => void) | undefined;
    const delay = window.setTimeout(() => {
      stop = runRegex(
        { pattern, flags, input, replacement },
        setResult,
        setStatus,
      );
    }, 225);
    return () => {
      window.clearTimeout(delay);
      stop?.();
    };
  }, [pattern, flags, input, replacement]);
  const output = result
    ? mode === "Replace"
      ? result.output
      : result.matches
          .map((m) =>
            mode === "Extract"
              ? m.value
              : "At " +
                m.index +
                "   " +
                JSON.stringify(m.value) +
                m.groups
                  .map(
                    (group, i) =>
                      "\n  $" +
                      (i + 1) +
                      "   " +
                      (group === undefined
                        ? "Unmatched"
                        : JSON.stringify(group)),
                  )
                  .join(""),
          )
          .join("\n")
    : "";
  return (
    <>
      <div className="toolbar">
        <label style={{ flex: "1 1 14rem", minWidth: 0 }}>
          Pattern{" "}
          <input
            style={{ width: "100%", minWidth: 0 }}
            placeholder="Enter a JavaScript regex"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            spellCheck={false}
          />
        </label>
        <label>
          Flags{" "}
          <input
            style={{ width: 75 }}
            title="g global, i ignore case, m multiline, s dot all, u Unicode"
            value={flags}
            onChange={(e) => setFlags(e.target.value)}
          />
        </label>
        <label>
          Mode{" "}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option>Matches</option>
            <option>Extract</option>
            <option>Replace</option>
          </select>
        </label>
        {mode === "Replace" && (
          <label>
            Replace with{" "}
            <input
              value={replacement}
              placeholder="Use $1 for group 1"
              onChange={(e) => setReplacement(e.target.value)}
            />
          </label>
        )}
      </div>
      {status && (
        <div className="error" role="alert">
          {status}
        </div>
      )}
      <div className="panes">
        <Panel
          title="Test text"
          value={input}
          onChange={setInput}
          placeholder="Paste text to test…"
        />
        <Panel
          title={result ? mode + " · " + result.matches.length : mode}
          value={output}
          placeholder={result ? "No output" : "Enter a pattern to begin"}
        >
          {mode === "Matches" && result?.matches.length ? (
            <div className="match-report">
              <pre>
                {result.matches.map((match, i) => (
                  <span key={i}>
                    {input.slice(
                      i
                        ? result.matches[i - 1].index +
                            result.matches[i - 1].value.length
                        : 0,
                      match.index,
                    )}
                    <mark>{match.value || "│"}</mark>
                  </span>
                ))}
                {input.slice(
                  result.matches.at(-1)!.index +
                    result.matches.at(-1)!.value.length,
                )}
              </pre>
              <pre>{output}</pre>
            </div>
          ) : null}
        </Panel>
      </div>
      <div className="actions">
        <button
          onClick={() => {
            setPattern("");
            setInput("");
            setReplacement("");
            setFlags("g");
          }}
        >
          Clear
        </button>
      </div>
    </>
  );
}

const initial: Options = {
  trim: true,
  unique: true,
  removeEmpty: true,
  delimiter: "\n",
  join: "\n",
  prefix: "",
  suffix: "",
  casing: "Original",
  order: "Original",
};
export function Transformer() {
  const [input, setInput] = useState("");
  const [o, set] = useState(initial);
  const delimiters = {
    "New line": "\n",
    Comma: ",",
    Tab: "\t",
    Space: " ",
    Pipe: "|",
    Semicolon: ";",
  };
  const output = transformList(input, o);
  return (
    <>
      <div className="toolbar">
        {(["delimiter", "join", "casing", "order"] as const).map((k) => (
          <label key={k}>
            {
              {
                delimiter: "Split by",
                join: "Join with",
                casing: "Case",
                order: "Sort",
              }[k]
            }{" "}
            <select
              value={o[k]}
              onChange={(e) => set({ ...o, [k]: e.target.value })}
            >
              {k === "delimiter" || k === "join"
                ? Object.entries(delimiters).map(([name, value]) => (
                    <option key={name} value={value}>
                      {name}
                    </option>
                  ))
                : (k === "order"
                    ? ["Original", "Ascending", "Descending"]
                    : ["Original", "Lowercase", "Uppercase", "Title case"]
                  ).map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="toolbar">
        {(["trim", "removeEmpty", "unique"] as const).map((k) => (
          <Toggle
            key={k}
            label={
              {
                trim: "Trim",
                removeEmpty: "Remove blanks",
                unique: "Deduplicate",
              }[k]
            }
            value={o[k]}
            change={(v) => set({ ...o, [k]: v })}
          />
        ))}
        {(["prefix", "suffix"] as const).map((k) => (
          <label key={k}>
            {k === "prefix" ? "Prefix" : "Suffix"}{" "}
            <input
              style={{ width: 80 }}
              value={o[k]}
              onChange={(e) => set({ ...o, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="panes">
        <Panel
          title="Input"
          value={input}
          onChange={setInput}
          placeholder="Paste your list…"
        />
        <Panel
          title="Output"
          value={output}
          placeholder="Transformed list appears here"
        />
      </div>
      <div className="actions">
        <button onClick={() => setInput("")}>Clear</button>
        <button onClick={() => set(initial)}>Reset options</button>
      </div>
    </>
  );
}

export function SchemaCompare() {
  const p = usePair();
  const [schema, setSchema] = useState(false);
  const [tab, setTab] = useState<"left" | "right" | "common" | "changed">(
    "left",
  );
  let result;
  try {
    result = compareSchema(p.left, p.right, schema, p.ignore);
  } catch (e) {
    result = String(e);
  }
  return (
    <>
      <div className="toolbar">
        <label>
          Compare{" "}
          <select
            value={schema ? "Schema" : "List"}
            onChange={(e) => {
              setSchema(e.target.value === "Schema");
              setTab("left");
            }}
          >
            <option>List</option>
            <option>Schema</option>
          </select>
        </label>
        {p.options}
      </div>
      {p.editors(
        schema
          ? "One column per line, e.g.\nid INT\nprice DECIMAL(10, 2)"
          : "One item per line…",
      )}
      <div className="actions">{p.buttons}</div>
      {typeof result === "string" ? (
        <div className="error">{result}</div>
      ) : (
        (p.left || p.right) && (
          <>
            <div className="actions">
              {(["left", "right", "common", "changed"] as const).map(
                (k) =>
                  (schema || k !== "changed") && (
                    <button
                      key={k}
                      className={tab === k ? "primary" : ""}
                      onClick={() => setTab(k)}
                    >
                      {
                        {
                          left: "Only left",
                          right: "Only right",
                          common: "Common",
                          changed: "Changed types",
                        }[k]
                      }{" "}
                      · {result[k].length}
                    </button>
                  ),
              )}
            </div>
            <Panel
              title="Results"
              value={result[tab].join("\n")}
              placeholder="No items in this group"
            />
          </>
        )
      )}
    </>
  );
}
