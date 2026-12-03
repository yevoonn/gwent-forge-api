import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { prisma } from "../../lib/prisma.js";
import { findCards } from "./service.js";

let findManyMock: jest.SpiedFunction<typeof prisma.card.findMany>;

interface CardRecord {
  code: string;
  power: number | null;
  image_url: string | null;
  card_translation: { name: string }[];
  card_type: {
    code: string;
    card_type_translation: { name: string }[];
  };
  card_range: null;
  card_ability_relationship: [];
  deck: {
    id: number;
    code: string;
    deck_translation: { name: string }[];
  };
}

function createCard(code: string, name: string): CardRecord {
  return {
    code,
    power: 5,
    image_url: null,
    card_translation: [{ name }],
    card_type: {
      code: "UNIT",
      card_type_translation: [{ name: "Unit" }],
    },
    card_range: null,
    card_ability_relationship: [],
    deck: {
      id: 1,
      code: "NORTHERN_REALMS",
      deck_translation: [{ name: "Northern Realms" }],
    },
  };
}

function mockCards(cards: CardRecord[]): void {
  findManyMock.mockResolvedValue(cards as never);
}

beforeEach(() => {
  findManyMock = jest.spyOn(prisma.card, "findMany");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("findCards", () => {
  it("passes filters, ordering, and the requested language to Prisma", async () => {
    mockCards([]);

    await findCards({
      filters: {
        deck: "NORTHERN_REALMS",
        type: "UNIT",
        range: "MELEE",
        abilities: ["DAMAGE"],
        search: "Geralt",
        lang: "pl",
        is_deck_card: true,
        codes: ["GERALT_1"],
      },
      lang: "pl",
      sort: "power_desc",
    });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        is_deck_card: true,
        deck: { code: "NORTHERN_REALMS" },
        card_type: { code: "UNIT" },
        card_range: { code: "MELEE" },
        card_ability_relationship: {
          some: { card_ability: { code: { in: ["DAMAGE"] } } },
        },
        card_translation: {
          some: {
            language: { code: "pl" },
            name: { contains: "Geralt", mode: "insensitive" },
          },
        },
        code: { in: ["GERALT_1"] },
      },
      orderBy: { power: "desc" },
      select: expect.objectContaining({
        card_translation: expect.objectContaining({
          where: { language: { code: "pl" } },
        }),
        card_type: expect.objectContaining({
          select: expect.objectContaining({
            card_type_translation: expect.objectContaining({
              where: { language: { code: "pl" } },
            }),
          }),
        }),
        card_range: expect.objectContaining({
          select: expect.objectContaining({
            card_range_translation: expect.objectContaining({
              where: { language: { code: "pl" } },
            }),
          }),
        }),
        card_ability_relationship: expect.objectContaining({
          select: expect.objectContaining({
            card_ability: expect.objectContaining({
              select: expect.objectContaining({
                card_ability_translation: expect.objectContaining({
                  where: { language: { code: "pl" } },
                }),
              }),
            }),
          }),
        }),
        deck: expect.objectContaining({
          select: expect.objectContaining({
            deck_translation: expect.objectContaining({
              where: { language: { code: "pl" } },
            }),
          }),
        }),
      }),
    });
  });

  it("maps cards and sorts the results by translated name", async () => {
    mockCards([
      createCard("Z_CARD", "Żołnierz"),
      createCard("A_CARD", "Anna"),
    ]);

    const cards = await findCards({
      filters: { lang: "pl", is_deck_card: true },
      lang: "pl",
      sort: "name_asc",
    });

    expect(
      cards.map(({ code, name, type, deck }) => ({
        code,
        name,
        type,
        deck,
      })),
    ).toEqual([
      {
        code: "A_CARD",
        name: "Anna",
        type: { code: "UNIT", name: "Unit" },
        deck: { id: 1, code: "NORTHERN_REALMS", name: "Northern Realms" },
      },
      {
        code: "Z_CARD",
        name: "Żołnierz",
        type: { code: "UNIT", name: "Unit" },
        deck: { id: 1, code: "NORTHERN_REALMS", name: "Northern Realms" },
      },
    ]);
  });

  it("returns an empty array when Prisma finds no cards", async () => {
    mockCards([]);

    await expect(
      findCards({
        filters: { lang: "en", is_deck_card: true },
        lang: "en",
        sort: "name_asc",
      }),
    ).resolves.toEqual([]);
  });
});
