import { useState, useRef, type ReactNode } from "react";
import { Eraser, Copy, Clipboard, Check, Download } from "lucide-react";
import Prism from "prismjs";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-json";

function plain(t: string | Prism.Token | Array<string | Prism.Token>): string {
  return typeof t === "string"
    ? t
    : Array.isArray(t)
      ? t.map(plain).join("")
      : plain(t.content);
}
export function Panel({
  title,
  value,
  onChange,
  placeholder,
  children,
  language,
}: {
  title: string;
  value: string;
  onChange?: (s: string) => void;
  placeholder?: string;
  children?: ReactNode;
  language?: "sql" | "json";
}) {
  const [note, set] = useState("");
  const gutter = useRef<HTMLDivElement>(null);
  const numbered = language && !children && value.length < 50000;
  async function clipboard(paste = false) {
    try {
      if (paste && onChange) onChange(await navigator.clipboard.readText());
      else await navigator.clipboard.writeText(value);
      set(paste ? "Pasted" : "Copied");
    } catch {
      set("Use keyboard shortcuts");
    }
    setTimeout(() => set(""), 2200);
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([value], { type: "text/plain" }));
    link.download = "datakit." + (language || "txt");
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  return (
    <section className="panel">
      <header>
        <strong>{title}</strong>
        <small role="status">{note}</small>
        {onChange && value && (
          <button title={"Clear " + title} onClick={() => onChange("")}>
            <Eraser />
          </button>
        )}
        <button
          disabled={!value}
          title={"Copy " + title}
          onClick={() => clipboard()}
        >
          {note === "Copied" ? <Check /> : <Copy />}
        </button>
        {onChange ? (
          <button title={"Paste into " + title} onClick={() => clipboard(true)}>
            <Clipboard />
          </button>
        ) : (
          <button
            disabled={!value}
            title={"Download " + title}
            onClick={download}
          >
            <Download />
          </button>
        )}
      </header>
      <div
        className={numbered ? "editor numbered" : "editor"}
        onScrollCapture={(e) => {
          if (gutter.current && e.target !== gutter.current)
            gutter.current.scrollTop = (e.target as HTMLElement).scrollTop;
        }}
      >
        {numbered && (
          <div aria-hidden="true" className="gutter" ref={gutter}>
            {value
              .split("\n")
              .map((_, i) => i + 1)
              .join("\n")}
          </div>
        )}
        {children ??
          (!onChange && language && value && value.length < 50000 ? (
            <pre>
              {Prism.tokenize(value, Prism.languages[language]).map((t, i) =>
                typeof t === "string" ? (
                  t
                ) : (
                  <span key={i} className={"token " + t.type}>
                    {plain(t.content)}
                  </span>
                ),
              )}
            </pre>
          ) : (
            <textarea
              wrap={numbered ? "off" : "soft"}
              spellCheck={false}
              aria-label={title}
              readOnly={!onChange}
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              placeholder={placeholder}
            />
          ))}
      </div>
      {!children && (
        <div className="editor-stats">
          {value ? (
            <>
              {(value.match(/\n/g)?.length ?? 0) + 1}{" "}
              {value.includes("\n") ? "lines" : "line"} ·{" "}
              {new Blob([value]).size.toLocaleString()} bytes
            </>
          ) : onChange ? (
            "Ready for input"
          ) : (
            "Waiting for input"
          )}
        </div>
      )}
    </section>
  );
}
