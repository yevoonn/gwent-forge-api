import { describe, expect, it } from "@jest/globals";

import { mapCardRanges } from "./mapper.js";

describe("mapCardRanges", () => {
  it("maps range codes and translated names", () => {
    expect(
      mapCardRanges([
        {
          code: "MELEE",
          card_range_translation: [{ name: "Melee" }],
        },
        {
          code: "RANGED",
          card_range_translation: [{ name: "Ranged" }],
        },
      ]),
    ).toEqual([
      { code: "MELEE", name: "Melee" },
      { code: "RANGED", name: "Ranged" },
    ]);
  });

  it("uses null when a range has no translation", () => {
    expect(
      mapCardRanges([{ code: "UNKNOWN", card_range_translation: [] }]),
    ).toEqual([{ code: "UNKNOWN", name: null }]);
  });

  it("returns an empty array when there are no ranges", () => {
    expect(mapCardRanges([])).toEqual([]);
  });
});
