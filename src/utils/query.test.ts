import { describe, expect, it } from "@jest/globals";

import { parseQueryArray } from "./query.js";

describe("parseQueryArray", () => {
  it("returns undefined when the query parameter is missing", () => {
    expect(parseQueryArray(undefined)).toBeUndefined();
  });

  it("parses comma-separated values and trims whitespace", () => {
    expect(parseQueryArray("A, B ,, C ")).toEqual(["A", "B", "C"]);
  });

  it("returns repeated query parameters as an array", () => {
    expect(parseQueryArray(["A", "B"])).toEqual(["A", "B"]);
  });
});
