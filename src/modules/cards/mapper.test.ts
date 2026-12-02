import { describe, expect, it } from "@jest/globals";

import { mapCards } from "./mapper.js";

describe("mapCards", () => {
  it("maps card fields, relations, and their translations", () => {
    expect(
      mapCards([
        {
          code: "GERALT_1",
          power: 10,
          image_url: "https://example.com/geralt.png",
          card_translation: [{ name: "Geralt of Rivia" }],
          card_type: {
            code: "UNIT",
            card_type_translation: [{ name: "Unit" }],
          },
          card_range: {
            code: "MELEE",
            card_range_translation: [{ name: "Melee" }],
          },
          card_ability_relationship: [
            {
              card_ability: {
                code: "DAMAGE",
                card_ability_translation: [
                  { name: "Damage", description: "Deal 2 damage." },
                ],
              },
            },
          ],
          deck: {
            id: 1,
            code: "NORTHERN_REALMS",
            deck_translation: [{ name: "Northern Realms" }],
          },
        },
      ]),
    ).toEqual([
      {
        code: "GERALT_1",
        power: 10,
        image_url: "https://example.com/geralt.png",
        name: "Geralt of Rivia",
        type: { code: "UNIT", name: "Unit" },
        range: { code: "MELEE", name: "Melee" },
        abilities: [
          {
            code: "DAMAGE",
            name: "Damage",
            description: "Deal 2 damage.",
          },
        ],
        deck: {
          id: 1,
          code: "NORTHERN_REALMS",
          name: "Northern Realms",
        },
      },
    ]);
  });

  it("uses null for missing translations and preserves a missing range", () => {
    expect(
      mapCards([
        {
          code: "UNKNOWN_CARD",
          power: null,
          image_url: null,
          card_translation: [],
          card_type: {
            code: "SPECIAL",
            card_type_translation: [],
          },
          card_range: null,
          card_ability_relationship: [],
          deck: {
            id: 2,
            code: "NEUTRAL",
            deck_translation: [],
          },
        },
      ]),
    ).toEqual([
      {
        code: "UNKNOWN_CARD",
        power: null,
        image_url: null,
        name: null,
        type: { code: "SPECIAL", name: null },
        range: { code: undefined, name: null },
        abilities: [],
        deck: { id: 2, code: "NEUTRAL", name: null },
      },
    ]);
  });

  it("returns an empty array when there are no cards", () => {
    expect(mapCards([])).toEqual([]);
  });
});
