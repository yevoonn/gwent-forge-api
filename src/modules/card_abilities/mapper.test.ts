import { describe, expect, it } from "@jest/globals";

import { mapCardAbilities } from "./mapper.js";

describe("mapCardAbilities", () => {
  it("maps ability codes and translated names", () => {
    expect(
      mapCardAbilities([
        {
          code: "DAMAGE",
          card_ability_translation: [{ name: "Obrażenia" }],
        },
        {
          code: "BOOST",
          card_ability_translation: [{ name: "Wzmocnienie" }],
        },
      ]),
    ).toEqual([
      { code: "DAMAGE", name: "Obrażenia" },
      { code: "BOOST", name: "Wzmocnienie" },
    ]);
  });

  it("uses null when an ability has no translation", () => {
    expect(
      mapCardAbilities([{ code: "UNKNOWN", card_ability_translation: [] }]),
    ).toEqual([{ code: "UNKNOWN", name: null }]);
  });

  it("returns an empty array when there are no abilities", () => {
    expect(mapCardAbilities([])).toEqual([]);
  });
});
