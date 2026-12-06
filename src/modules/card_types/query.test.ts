import { describe, expect, it } from "@jest/globals";

import { buildWhere, getOrderBy } from "./query.js";

describe("getOrderBy", () => {
  it.each([
    ["id_asc", { id: "asc" }],
    ["id_desc", { id: "desc" }],
    ["code_asc", { code: "asc" }],
    ["code_desc", { code: "desc" }],
    [undefined, { code: "asc" }],
    ["unknown", { code: "asc" }],
  ])("returns the order for %s", (sort, expected) => {
    expect(getOrderBy(sort)).toEqual(expected);
  });
});

describe("buildWhere", () => {
  it("returns no conditions when no optional filters are provided", () => {
    expect(buildWhere({ lang: "en" })).toEqual({});
  });

  it("builds search and code conditions together", () => {
    expect(
      buildWhere({
        search: "Unit",
        lang: "pl",
        codes: ["UNIT", "SPECIAL"],
      }),
    ).toEqual({
      card_type_translation: {
        some: {
          language: { code: "pl" },
          name: { contains: "Unit", mode: "insensitive" },
        },
      },
      code: { in: ["UNIT", "SPECIAL"] },
    });
  });

  it("omits empty search and code filters", () => {
    expect(
      buildWhere({
        search: "",
        lang: "en",
        codes: [],
      }),
    ).toEqual({});
  });
});
