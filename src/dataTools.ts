import Papa from "papaparse";
import YAML from "yaml";

// Preserve quoted regions and line comment boundaries while collapsing whitespace.
export function compactSql(sql: string): string {
  const tokens =
    /(--[^\r\n]*|#[^\r\n]*)(?:\r?\n|$)\s*|\/\*[\s\S]*?\*\/|(\$\w*\$)[\s\S]*?\2|'(?:''|\\[\s\S]|[^'\\])*'|"(?:""|\\[\s\S]|[^"\\])*"|\x60(?:\x60\x60|[^\x60])*\x60|\[(?:\]\]|[^\]])*\]|(\s+)/g;
  return sql
    .trim()
    .replace(tokens, (match, line, _tag, space) =>
      line ? line + "\n" : space ? " " : match,
    )
    .trim();
}

function cells(text: string, delimiter: string) {
  const result = Papa.parse<string[]>(text, {
    delimiter,
    skipEmptyLines: true,
  });
  if (result.errors.length) throw Error(result.errors[0].message);
  return result.data;
}

export function makeList(
  text: string,
  mode: string,
  trim: boolean,
  distinct: boolean,
  batch: number,
  separator = "Auto",
) {
  const delimiter =
    separator === "Lines"
      ? "\0"
      : separator === "Tabs" || (separator === "Auto" && text.includes("\t"))
        ? "\t"
        : ",";
  let values = cells(text, delimiter)
    .flat()
    .map((s) => (trim ? s.trim() : s))
    .filter(Boolean);
  if (distinct) values = [...new Set(values)];
  if (!Number.isSafeInteger(batch) || batch < 0)
    throw Error("Enter a whole batch size or leave it blank.");
  const size = batch || values.length;
  const groups = [];
  for (let i = 0; i < values.length; i += size) {
    const body = values
      .slice(i, i + size)
      .map((value) => {
        if (mode === "Numbers") {
          if (!/^[+-]?\d+(?:\.\d+)?$/.test(value))
            throw Error("Numbers only. Choose SQL IN for text values.");
          return value;
        }
        if (mode === "Python" || mode === "Double quotes")
          return JSON.stringify(value);
        return "'" + value.replaceAll("'", "''") + "'";
      })
      .join(", ");
    groups.push(
      mode === "Python"
        ? "[" + body + "]"
        : mode === "SQL IN" || mode === "Numbers"
          ? "IN (" + body + ")"
          : body,
    );
  }
  return groups.join("\n");
}

function safeNumber(value: unknown) {
  if (
    typeof value === "number" &&
    (!Number.isFinite(value) ||
      (Number.isInteger(value) && !Number.isSafeInteger(value)))
  ) {
    throw Error(
      "Number exceeds safe precision. Quote large identifiers as strings.",
    );
  }
  return value;
}

export function parseJson(text: string): unknown {
  return JSON.parse(text, (_, value) => safeNumber(value));
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object";
}

export function compareJson(left: unknown, right: unknown) {
  const changes: string[] = [];
  function visit(a: unknown, b: unknown, path: string) {
    if (a === b) return;
    if (record(a) && record(b) && Array.isArray(a) === Array.isArray(b)) {
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const suffix = Array.isArray(a)
          ? "[" + key + "]"
          : /^\w+$/.test(key)
            ? "." + key
            : "[" + JSON.stringify(key) + "]";
        visit(
          Object.hasOwn(a, key) ? a[key] : undefined,
          Object.hasOwn(b, key) ? b[key] : undefined,
          path + suffix,
        );
      }
    } else {
      changes.push(
        path +
          "   " +
          (JSON.stringify(a) ?? "(missing)") +
          " → " +
          (JSON.stringify(b) ?? "(missing)"),
      );
    }
  }
  visit(left, right, "$");
  return changes.join("\n");
}

function markdownRows(text: string) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^\||(?<!\\)\|$/g, "")
        .split(/(?<!\\)\|/)
        .map((s) =>
          s
            .trim()
            .replaceAll("\\|", "|")
            .replaceAll("<br>", "\n")
            .replaceAll("&#92;", "\\")
            .replaceAll("&lt;", "<")
            .replaceAll("&amp;", "&"),
        ),
    );
  if (
    !rows[1] ||
    rows[1].length !== rows[0].length ||
    rows[1].some((s) => !/^:?-{3,}:?$/.test(s))
  )
    throw Error("Add a Markdown separator row under the headers.");
  rows.splice(1, 1);
  return rows;
}

function asTable(text: string, from: string) {
  const [header, ...rows] =
    from === "Markdown"
      ? markdownRows(text)
      : cells(text, from === "CSV" ? "," : "\t");
  if (
    !header ||
    header.some((key) => !key.trim()) ||
    new Set(header).size !== header.length
  )
    throw Error("Use a unique, non-empty name for each column.");
  return rows.map((row, index) => {
    if (row.length !== header.length)
      throw Error(
        "Data row " + (index + 1) + " needs " + header.length + " cells.",
      );
    return Object.fromEntries(header.map((key, i) => [key, row[i]]));
  });
}

export function convert(
  text: string,
  from: string,
  to: string,
  protect = false,
): string {
  const data: unknown =
    from === "JSON"
      ? parseJson(text)
      : from === "YAML"
        ? YAML.parse(text, {
            maxAliasCount: 0,
            reviver: (_, value) => safeNumber(value),
          })
        : asTable(text, from);
  if (to === "JSON") return JSON.stringify(data, null, 2);
  if (to === "YAML") return YAML.stringify(data);
  const rows: unknown[] = Array.isArray(data) ? data : [data];
  if (!rows.length || !rows.every((row) => record(row) && !Array.isArray(row)))
    throw Error(
      "Use an object or a non-empty array of objects to create a table.",
    );
  const records = rows as Record<string, unknown>[];
  const header = [...new Set(records.flatMap((row) => Object.keys(row)))];
  if (!header.length || header.some((k) => !k.trim()))
    throw Error("Give each column a name.");
  if (header.length * records.length > 1000000)
    throw Error(
      "Split the table into fewer than one million cells per conversion.",
    );
  const table = [
    header,
    ...records.map((row) =>
      header.map((key) => {
        const value = Object.hasOwn(row, key) ? row[key] : "";
        return record(value) ? JSON.stringify(value) : String(value ?? "");
      }),
    ),
  ];
  if (to !== "Markdown") {
    // Signed numbers are safe spreadsheet values. Preserve their numeric type.
    const formula = /^(?![+-]\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$)[=+\-@\t\r\n]/;
    return Papa.unparse(table, {
      delimiter: to === "CSV" ? "," : "\t",
      newline: "\n",
      escapeFormulae: protect ? formula : false,
    });
  }
  table.splice(
    1,
    0,
    header.map(() => "---"),
  );
  return table
    .map(
      (row) =>
        "| " +
        row
          .map((s) =>
            s
              .replaceAll("&", "&amp;")
              .replaceAll("<", "&lt;")
              .replaceAll("\\", "&#92;")
              .replaceAll("|", "\\|")
              .replace(/\r?\n/g, "<br>"),
          )
          .join(" | ") +
        " |",
    )
    .join("\n");
}
