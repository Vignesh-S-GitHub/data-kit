import { expect, test } from "vitest";
import {
  compareJson,
  convert,
  makeList,
  compactSql,
  parseJson,
} from "./dataTools";

test("SQL retains spaces inside literals and line comment boundaries", () => {
  expect(compactSql("SELECT \n 'a  b',  $$x   y$$  -- note\n  FROM  t")).toBe(
    "SELECT 'a  b', $$x   y$$ -- note\nFROM t",
  );
});
test("spreadsheet cells are escaped, trimmed and deduplicated before batching", () => {
  expect(makeList(" O'Brien \tAB\nAB\tCD", "SQL IN", true, true, 2)).toBe(
    "IN ('O''Brien', 'AB')\nIN ('CD')",
  );
});
test("Python literals preserve backslashes and commas in CSV cells", () => {
  expect(makeList('"x,y",a\\b', "Python", true, true, 0)).toBe(
    '["x,y", "a\\\\b"]',
  );
});
test("numeric list rejects mixed input", () => {
  expect(() => makeList("1,a", "Numbers", true, true, 0)).toThrow();
});
test("JSON comparison ignores key order but reports array differences", () => {
  expect(compareJson({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe("");
  expect(compareJson({ a: [1] }, { a: [2] })).toContain("$.a[0]");
  expect(compareJson([], {})).not.toBe("");
  expect(compareJson({}, { constructor: 1 })).toContain("constructor");
});
test("JSON avoids silently rounding long integer IDs", () => {
  expect(() => parseJson("9007199254740993")).toThrow();
});
test("CSV preserves quoted delimiters, newlines and leading zeroes through YAML", () => {
  const csv = 'id,name\n001,"One,\nTwo"';
  expect(convert(convert(csv, "CSV", "YAML"), "YAML", "CSV")).toBe(csv);
});
test("Excel tab separated rows convert to JSON strings", () => {
  expect(JSON.parse(convert("k\tv\r\nx\t1\r\n", "Excel", "JSON"))).toEqual([
    { k: "x", v: "1" },
  ]);
});
test("Markdown tables preserve escaped pipe characters", () => {
  const csv = "id,name\n1,x|y";
  expect(convert(convert(csv, "CSV", "Markdown"), "Markdown", "CSV")).toBe(csv);
});
test("bad rows and ambiguous headers are reported", () => {
  expect(() => convert("a,b\n1", "CSV", "JSON")).toThrow();
  expect(() => convert("a,a\n1,2", "CSV", "JSON")).toThrow();
});
test("spreadsheet export protects formulas without changing negative numbers", () => {
  expect(convert('[{"x":"=A1","y":-3}]', "JSON", "Excel", true)).toBe(
    'x\ty\n"\'=A1"\t-3',
  );
});
test("spreadsheet rows retain missing trailing cells", () => {
  expect(convert('[{"x":1},{"y":2}]', "JSON", "TSV")).toBe("x\ty\n1\t\n\t2");
});
