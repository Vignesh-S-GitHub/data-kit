import { expect, test } from "vitest";
import {
  compareLines,
  compareSchema,
  evaluateRegex,
  transformList,
} from "./textTools";

test("line comparison respects each normalization setting", () => {
  expect(compareLines("One\na b", "one\nab", true, true)).toEqual([
    { left: "One", right: "one", changed: false },
    { left: "a b", right: "ab", changed: false },
  ]);
  expect(compareLines("a\nb", "b", false, false)[0]).toEqual({
    left: "a",
    changed: true,
  });
  expect(compareLines("A", "a", false, false)[0].changed).toBe(true);
});

test("regex captures groups, honors first match and supports replacement syntax", () => {
  const request = {
    pattern: "(?<id>\\d+)",
    flags: "",
    input: "x12 y34",
    replacement: "[$<id>]",
  };
  expect(evaluateRegex(request).output).toBe("x[12] y34");
  const result = evaluateRegex({ ...request, flags: "g" });
  expect(result.matches[1].groups).toEqual(["34"]);
  expect(result.output).toBe("x[12] y[34]");
  expect(() => evaluateRegex({ ...request, pattern: "[" })).toThrow();
  expect(
    evaluateRegex({ ...request, pattern: "(?=.)", flags: "g" }).matches,
  ).toHaveLength(7);
});

test("transform cleans before deduplication and sorts naturally", () => {
  expect(
    transformList(" B10, b2, ,B2", {
      delimiter: ",",
      join: "|",
      trim: true,
      unique: true,
      removeEmpty: true,
      order: "Ascending",
      casing: "Lowercase",
      prefix: "[",
      suffix: "]",
    }),
  ).toBe("[b2]|[b10]");
});

test("schema compares multiword types and decimal precision", () => {
  expect(
    compareSchema(
      "ID: INT\nprice decimal(10, 2)\nold date",
      "id int\nprice DOUBLE PRECISION\nnew date",
      true,
      true,
    ),
  ).toEqual({
    common: ["ID"],
    changed: ["price: decimal(10, 2) → DOUBLE PRECISION"],
    left: ["old"],
    right: ["new"],
  });
  expect(
    compareSchema("New York\nNew York", "New Jersey", false, false).left,
  ).toEqual(["New York"]);
});

import { vi } from "vitest";
import { runRegex } from "./textRunner";

test("changed lines are aligned beside each other", () => {
  expect(
    compareLines(
      "before\nold\nafter",
      "before\nnew\nextra\nafter",
      false,
      false,
    ),
  ).toEqual([
    { left: "before", right: "before", changed: false },
    { left: "old", right: "new", changed: true },
    { right: "extra", changed: true },
    { left: "after", right: "after", changed: false },
  ]);
});

test("stalled regex worker is terminated after two seconds", () => {
  const terminate = vi.fn(),
    status = vi.fn();
  vi.useFakeTimers();
  vi.stubGlobal(
    "Worker",
    class {
      terminate = terminate;
      postMessage() {}
    },
  );
  try {
    runRegex(
      { pattern: "x", input: "x", flags: "", replacement: "" },
      vi.fn(),
      status,
    );
    vi.advanceTimersByTime(2000);
    expect(terminate).toHaveBeenCalledOnce();
    expect(status).toHaveBeenCalledWith(expect.stringContaining("timed out"));
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
