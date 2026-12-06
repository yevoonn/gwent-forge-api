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
  it("omits all optional conditions when filters are absent", () => {
    expect(buildWhere({ lang: "en" })).toEqual({});
  });

  it.each([true, false])("includes is_special=%s", (is_special) => {
    expect(buildWhere({ lang: "en", is_special })).toEqual({ is_special });
  });

  it("builds search and code conditions together", () => {
    expect(
      buildWhere({
        search: "Damage",
        lang: "pl",
        codes: ["DAMAGE", "BOOST"],
        is_special: false,
      }),
    ).toEqual({
      is_special: false,
      card_ability_translation: {
        some: {
          language: { code: "pl" },
          name: { contains: "Damage", mode: "insensitive" },
        },
      },
      code: { in: ["DAMAGE", "BOOST"] },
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
