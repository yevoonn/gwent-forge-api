import { describe, expect, it } from "@jest/globals";

import { mapDecks } from "./mapper.js";

describe("mapDecks", () => {
  it("maps deck codes and translated names", () => {
    expect(
      mapDecks([
        {
          code: "NORTHERN_REALMS",
          deck_translation: [{ name: "Królestwa Północy" }],
        },
        {
          code: "NILFGAARD",
          deck_translation: [{ name: "Nilfgaard" }],
        },
      ]),
    ).toEqual([
      { code: "NORTHERN_REALMS", name: "Królestwa Północy" },
      { code: "NILFGAARD", name: "Nilfgaard" },
    ]);
  });

  it("uses null when a deck has no translation", () => {
    expect(
      mapDecks([{ code: "UNKNOWN", deck_translation: [] }]),
    ).toEqual([{ code: "UNKNOWN", name: null }]);
  });

  it("returns an empty array when there are no decks", () => {
    expect(mapDecks([])).toEqual([]);
  });
});
