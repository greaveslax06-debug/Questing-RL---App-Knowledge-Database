import { describe, expect, it } from "vitest";
import { parseCsv, parseCsvRecords } from "./csv";

describe("parseCsvRecords", () => {
  it("splits plain fields and lines", () => {
    expect(parseCsvRecords("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps commas inside quoted fields", () => {
    expect(parseCsvRecords('x\n"STANDARD, ELITE"')).toEqual([["x"], ["STANDARD, ELITE"]]);
  });

  it("unescapes doubled quotes", () => {
    expect(parseCsvRecords('x\n"[{""buff"": ""Energized""}]"')).toEqual([
      ["x"],
      ['[{"buff": "Energized"}]'],
    ]);
  });

  it("handles CRLF line endings, a byte order mark and blank lines", () => {
    expect(parseCsvRecords("﻿a,b\r\n1,2\r\n\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps empty fields", () => {
    expect(parseCsvRecords("a,b,c\n1,,3")).toEqual([
      ["a", "b", "c"],
      ["1", "", "3"],
    ]);
  });

  it("rejects an unterminated quote", () => {
    expect(() => parseCsvRecords('a\n"oops')).toThrow(/quoted field/);
  });
});

describe("parseCsv", () => {
  it("keys rows by the header", () => {
    expect(parseCsv("code,name\nFIT_WALK_L,Short walk")).toEqual([
      { code: "FIT_WALK_L", name: "Short walk" },
    ]);
  });

  it("rejects a row with the wrong number of fields", () => {
    expect(() => parseCsv("a,b\n1")).toThrow(/row 2 has 1 fields, expected 2/);
  });
});
