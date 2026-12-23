import { diffArrays } from "diff";

type Row = { left?: string; right?: string; changed: boolean };

export function compareLines(
  left: string,
  right: string,
  ignoreCase: boolean,
  whitespace: boolean,
) {
  const split = (s: string) => (s ? s.split(/\r?\n/) : []);
  const a = split(left),
    b = split(right);
  const normalize = (line: string) => {
    const s = whitespace ? line.replace(/\s+/g, "") : line;
    return ignoreCase ? s.toLowerCase() : s;
  };
  const changes = diffArrays(a.map(normalize), b.map(normalize), {
    timeout: 250,
    maxEditLength: 2500,
  });
  if (!changes) throw Error("Too many differences. Compare smaller sections.");
  const rows: Row[] = [];
  let i = 0,
    j = 0;
  let pending = 0;
  for (const part of changes) {
    if (!part.added) pending = rows.length;
    for (let k = 0; k < part.count; k++) {
      if (part.removed) rows.push({ left: a[i++], changed: true });
      else if (part.added) {
        if (pending < rows.length && rows[pending].changed)
          rows[pending++].right = b[j++];
        else {
          rows.push({ right: b[j++], changed: true });
          pending = rows.length;
        }
      } else rows.push({ left: a[i++], right: b[j++], changed: false });
    }
  }
  return rows;
}

export type RequestData = {
  pattern: string;
  flags: string;
  input: string;
  replacement: string;
};
export function evaluateRegex({
  pattern,
  flags,
  input,
  replacement,
}: RequestData) {
  const regex = new RegExp(pattern, flags);
  const matches: {
    index: number;
    value: string;
    groups: (string | undefined)[];
  }[] = [];
  const first = regex.global ? null : regex.exec(input);
  const results = regex.global ? input.matchAll(regex) : first ? [first] : [];
  let size = 0;
  for (const m of results) {
    size += m.reduce((total, group) => total + (group?.length ?? 0) + 1, 0);
    if (matches.length >= 5000 || size > 2000000)
      throw Error("Too many results. Narrow the pattern or shorten the input.");
    matches.push({ index: m.index!, value: m[0], groups: m.slice(1) });
  }
  regex.lastIndex = 0;
  return { matches, output: input.replace(regex, replacement) };
}

export type Options = {
  trim: boolean;
  unique: boolean;
  removeEmpty: boolean;
  delimiter: string;
  join: string;
  casing: string;
  order: string;
  prefix: string;
  suffix: string;
};
export function transformList(input: string, o: Options) {
  if (!input) return "";
  let items = input
    .replace(/\r\n/g, "\n")
    .split(o.delimiter)
    .map((item) => {
      const s = o.trim ? item.trim() : item;
      if (o.casing === "Lowercase") return s.toLowerCase();
      if (o.casing === "Uppercase") return s.toUpperCase();
      if (o.casing === "Title case")
        return s.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
      return s;
    });
  if (o.removeEmpty) items = items.filter((s) => s.trim());
  if (o.unique) items = [...new Set(items)];
  if (o.order !== "Original") {
    items.sort(new Intl.Collator(undefined, { numeric: true }).compare);
    if (o.order === "Descending") items.reverse();
  }
  return items.map((s) => o.prefix + s + o.suffix).join(o.join);
}

export function compareSchema(
  left: string,
  right: string,
  schema: boolean,
  ignoreCase: boolean,
) {
  const parse = (input: string) => {
    const map = new Map<string, { name: string; type: string }>();
    for (const line of input.split(/\r?\n/)) {
      const text = line.trim();
      if (!text) continue;
      const fields = schema
        ? /^([^\s:,]+)(?:\s*[:,]\s*|\s+)(.+)$/.exec(text.replace(/,$/, ""))
        : null;
      const name = fields?.[1] ?? text;
      const key = ignoreCase ? name.toLowerCase() : name;
      const type = fields?.[2]?.trim() ?? "";
      if (schema && map.has(key) && map.get(key)?.type !== type)
        throw Error("Conflicting types for " + name);
      map.set(key, { name, type });
    }
    return map;
  };
  const a = parse(left),
    b = parse(right);
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/\s*([(),])\s*/g, "$1");
  const common: string[] = [],
    changed: string[] = [],
    onlyA: string[] = [],
    onlyB: string[] = [];
  for (const [key, { name, type }] of a) {
    const other = b.get(key);
    if (!other) onlyA.push(name);
    else if (normalize(type) !== normalize(other.type))
      changed.push(name + ": " + (type || "?") + " → " + (other.type || "?"));
    else common.push(name);
  }
  for (const [key, { name }] of b) if (!a.has(key)) onlyB.push(name);
  return { common, changed, left: onlyA, right: onlyB };
}
