import { describe, expect, it } from "@jest/globals";

import { mapUserDeckDetail, mapUserDeckListItems } from "./mapper.js";

describe("mapUserDeckListItems", () => {
  it("maps user decks and their translated fields", () => {
    const createdAt = new Date("2026-01-01T10:00:00.000Z");
    const updatedAt = new Date("2026-01-02T10:00:00.000Z");

    expect(
      mapUserDeckListItems([
        {
          id: 7,
          deck: { id: 2, code: "NORTHERN_REALMS" },
          createdAt,
          updatedAt,
          user_deck_translation: [
            { name: "My deck", description: "A test deck" },
          ],
        },
      ]),
    ).toEqual([
      {
        id: 7,
        deck: { id: 2, code: "NORTHERN_REALMS" },
        name: "My deck",
        description: "A test deck",
        createdAt,
        updatedAt,
      },
    ]);
  });

  it("uses null for missing translation fields and supports empty results", () => {
    expect(
      mapUserDeckListItems([
        {
          id: 7,
          deck: { id: 2, code: "NORTHERN_REALMS" },
          createdAt: new Date("2026-01-01T10:00:00.000Z"),
          updatedAt: new Date("2026-01-02T10:00:00.000Z"),
          user_deck_translation: [],
        },
      ]),
    ).toEqual([
      {
        id: 7,
        deck: { id: 2, code: "NORTHERN_REALMS" },
        name: null,
        description: null,
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
        updatedAt: new Date("2026-01-02T10:00:00.000Z"),
      },
    ]);
    expect(mapUserDeckListItems([])).toEqual([]);
  });
});

describe("mapUserDeckDetail", () => {
  it("maps card codes and deck translations", () => {
    const createdAt = new Date("2026-01-01T10:00:00.000Z");
    const updatedAt = new Date("2026-01-02T10:00:00.000Z");

    expect(
      mapUserDeckDetail({
        id: 7,
        deck: { id: 2, code: "NORTHERN_REALMS" },
        createdAt,
        updatedAt,
        user_deck_translation: [
          { name: "My deck", description: "A test deck" },
        ],
        user_deck_card: [{ card: { code: "GERALT_1" } }, { card: { code: "TRISS_1" } }],
      }),
    ).toEqual({
      id: 7,
      deck: { id: 2, code: "NORTHERN_REALMS" },
      name: "My deck",
      description: "A test deck",
      cardCodes: ["GERALT_1", "TRISS_1"],
      createdAt,
      updatedAt,
    });
  });

  it("uses null translation fields when no translation exists", () => {
    expect(
      mapUserDeckDetail({
        id: 7,
        deck: { id: 2, code: "NORTHERN_REALMS" },
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
        updatedAt: new Date("2026-01-02T10:00:00.000Z"),
        user_deck_translation: [],
        user_deck_card: [],
      }),
    ).toMatchObject({
      name: null,
      description: null,
      cardCodes: [],
    });
  });
});
