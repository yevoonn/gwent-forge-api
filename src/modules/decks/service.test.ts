import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { prisma } from "../../lib/prisma.js";
import { findDecks } from "./service.js";

let findManyMock: jest.SpiedFunction<typeof prisma.deck.findMany>;

interface DeckRecord {
  code: string;
  deck_translation: { name: string }[];
}

function mockDecks(decks: DeckRecord[]): void {
  findManyMock.mockResolvedValue(decks as never);
}

beforeEach(() => {
  findManyMock = jest.spyOn(prisma.deck, "findMany");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("findDecks", () => {
  it("passes search, codes, ordering, and the requested language to Prisma", async () => {
    mockDecks([]);

    await findDecks({
      filters: {
        search: "Northern",
        lang: "pl",
        codes: ["NORTHERN_REALMS"],
      },
      lang: "pl",
      sort: "id_desc",
    });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        deck_translation: {
          some: {
            language: { code: "pl" },
            name: { contains: "Northern", mode: "insensitive" },
          },
        },
        code: { in: ["NORTHERN_REALMS"] },
      },
      orderBy: { id: "desc" },
      select: {
        code: true,
        deck_translation: {
          where: { language: { code: "pl" } },
          take: 1,
          select: { name: true },
        },
      },
    });
  });

  it("maps decks and sorts results by translated name", async () => {
    mockDecks([
      { code: "NILFGAARD", deck_translation: [{ name: "Nilfgaard" }] },
      {
        code: "NORTHERN_REALMS",
        deck_translation: [{ name: "Królestwa Północy" }],
      },
    ]);

    const decks = await findDecks({
      filters: { lang: "pl" },
      lang: "pl",
      sort: "name_asc",
    });

    expect(decks).toEqual([
      { code: "NORTHERN_REALMS", name: "Królestwa Północy" },
      { code: "NILFGAARD", name: "Nilfgaard" },
    ]);
  });

  it("returns an empty array when Prisma finds no decks", async () => {
    mockDecks([]);

    await expect(
      findDecks({
        filters: { lang: "en" },
        lang: "en",
        sort: "code_asc",
      }),
    ).resolves.toEqual([]);
  });
});
