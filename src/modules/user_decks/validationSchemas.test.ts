import { describe, expect, it } from "@jest/globals";

import {
  createUserDeckSchema,
  updateUserDeckSchema,
} from "./validationSchemas.js";

describe("createUserDeckSchema", () => {
  it("accepts valid input and trims name and card codes", () => {
    expect(
      createUserDeckSchema.parse({
        deckId: 2,
        name: "  My deck  ",
        description: "Description",
        cardCodes: [" GERALT_1 ", " TRISS_1 "],
      }),
    ).toEqual({
      deckId: 2,
      name: "My deck",
      description: "Description",
      cardCodes: ["GERALT_1", "TRISS_1"],
    });
  });

  it("rejects duplicate codes and an empty card list", () => {
    expect(
      createUserDeckSchema.safeParse({
        deckId: 2,
        name: "My deck",
        cardCodes: ["GERALT_1", "GERALT_1"],
      }).success,
    ).toBe(false);

    expect(
      createUserDeckSchema.safeParse({
        deckId: 2,
        name: "My deck",
        cardCodes: [],
      }).success,
    ).toBe(false);
  });
});

describe("updateUserDeckSchema", () => {
  it("allows card replacement without a translation language", () => {
    expect(
      updateUserDeckSchema.safeParse({ cardCodes: ["GERALT_1"] }).success,
    ).toBe(true);
  });

  it("requires a language when updating name or description", () => {
    expect(
      updateUserDeckSchema.safeParse({ name: "New name" }).success,
    ).toBe(false);
    expect(
      updateUserDeckSchema.safeParse({ description: "New description" })
        .success,
    ).toBe(false);
    expect(
      updateUserDeckSchema.safeParse({
        lang: "pl",
        name: "New name",
      }).success,
    ).toBe(true);
  });
});
