import { describe, expect, it } from "@jest/globals";

import { parseQueryArray, sortByTranslatedName } from "./query.js";

describe("parseQueryArray", () => {
  it("returns undefined when the query parameter is missing", () => {
    expect(parseQueryArray(undefined)).toBeUndefined();
  });

  describe("sortByTranslatedName", () => {
    it("sorts translated names ascending and descending for the requested locale", () => {
      const items = [{ name: "Żaneta" }, { name: "Adam" }, { name: null }];

      expect(sortByTranslatedName(items, "name_asc", "pl")).toEqual([
        { name: null },
        { name: "Adam" },
        { name: "Żaneta" },
      ]);
      expect(sortByTranslatedName(items, "name_desc", "pl")).toEqual([
        { name: "Żaneta" },
        { name: "Adam" },
        { name: null },
      ]);
      expect(items).toEqual([{ name: "Żaneta" }, { name: "Adam" }, { name: null }]);
    });

    it("returns the original items when sorting by translated name is not requested", () => {
      const items = [{ name: "B" }, { name: "A" }];

      expect(sortByTranslatedName(items, "code_asc", "en")).toBe(items);
    });
  });

  it("parses comma-separated values and trims whitespace", () => {
    expect(parseQueryArray("A, B ,, C ")).toEqual(["A", "B", "C"]);
  });

  it("returns repeated query parameters as an array", () => {
    expect(parseQueryArray(["A", "B"])).toEqual(["A", "B"]);
  });
});
