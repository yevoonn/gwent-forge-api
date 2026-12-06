import { describe, expect, it } from "@jest/globals";

import { mapCardTypes } from "./mapper.js";

describe("mapCardTypes", () => {
  it("maps type codes and translated names", () => {
    expect(
      mapCardTypes([
        {
          code: "ARTIFACT",
          card_type_translation: [{ name: "Artifact" }],
        },
        {
          code: "UNIT",
          card_type_translation: [{ name: "Unit" }],
        },
      ]),
    ).toEqual([
      { code: "ARTIFACT", name: "Artifact" },
      { code: "UNIT", name: "Unit" },
    ]);
  });

  it("uses null when a type has no translation", () => {
    expect(
      mapCardTypes([{ code: "UNKNOWN", card_type_translation: [] }]),
    ).toEqual([{ code: "UNKNOWN", name: null }]);
  });

  it("returns an empty array when there are no types", () => {
    expect(mapCardTypes([])).toEqual([]);
  });
});
