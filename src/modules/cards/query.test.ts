import { describe, expect, it } from "@jest/globals";

import { buildWhere, getOrderBy } from "./query.js";

describe("getOrderBy", () => {
  it.each([
    ["power_asc", { power: "asc" }],
    ["power_desc", { power: "desc" }],
    ["code_asc", { code: "asc" }],
    ["code_desc", { code: "desc" }],
    [undefined, { code: "asc" }],
    ["unknown", { code: "asc" }],
  ])("returns the order for %s", (sort, expected) => {
    expect(getOrderBy(sort)).toEqual(expected);
  });
});

describe("buildWhere", () => {
  it("always filters by whether the card is a deck card", () => {
    expect(
      buildWhere({
        lang: "en",
        is_deck_card: true,
      }),
    ).toEqual({ is_deck_card: true });

    expect(
      buildWhere({
        lang: "en",
        is_deck_card: false,
      }),
    ).toEqual({ is_deck_card: false });
  });

  it("builds conditions for all provided filters", () => {
    expect(
      buildWhere({
        deck: "NORTHERN_REALMS",
        type: "UNIT",
        range: "MELEE",
        abilities: ["DAMAGE", "BOOST"],
        search: "Geralt",
        lang: "pl",
        is_deck_card: true,
        codes: ["GERALT_1", "GERALT_2"],
      }),
    ).toEqual({
      is_deck_card: true,
      deck: { code: "NORTHERN_REALMS" },
      card_type: { code: "UNIT" },
      card_range: { code: "MELEE" },
      card_ability_relationship: {
        some: {
          card_ability: { code: { in: ["DAMAGE", "BOOST"] } },
        },
      },
      card_translation: {
        some: {
          language: { code: "pl" },
          name: { contains: "Geralt", mode: "insensitive" },
        },
      },
      code: { in: ["GERALT_1", "GERALT_2"] },
    });
  });

  it("omits optional filters when their values are empty", () => {
    expect(
      buildWhere({
        deck: "",
        type: "",
        range: "",
        abilities: [],
        search: "",
        lang: "en",
        is_deck_card: true,
        codes: [],
      }),
    ).toEqual({ is_deck_card: true });
  });
});
