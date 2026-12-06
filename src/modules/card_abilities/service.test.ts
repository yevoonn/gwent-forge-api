import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { prisma } from "../../lib/prisma.js";
import { findCardAbilities } from "./service.js";

let findManyMock: jest.SpiedFunction<typeof prisma.cardAbility.findMany>;

interface CardAbilityRecord {
  code: string;
  card_ability_translation: { name: string }[];
}

function mockCardAbilities(abilities: CardAbilityRecord[]): void {
  findManyMock.mockResolvedValue(abilities as never);
}

beforeEach(() => {
  findManyMock = jest.spyOn(prisma.cardAbility, "findMany");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("findCardAbilities", () => {
  it("passes filters, ordering, and the requested language to Prisma", async () => {
    mockCardAbilities([]);

    await findCardAbilities({
      filters: {
        search: "Damage",
        lang: "pl",
        codes: ["DAMAGE"],
        is_special: false,
      },
      lang: "pl",
      sort: "id_desc",
    });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        is_special: false,
        card_ability_translation: {
          some: {
            language: { code: "pl" },
            name: { contains: "Damage", mode: "insensitive" },
          },
        },
        code: { in: ["DAMAGE"] },
      },
      orderBy: { id: "desc" },
      select: {
        code: true,
        card_ability_translation: {
          where: { language: { code: "pl" } },
          take: 1,
          select: { name: true },
        },
      },
    });
  });

  it("maps abilities and sorts results by translated name", async () => {
    mockCardAbilities([
      { code: "BOOST", card_ability_translation: [{ name: "Wzmocnienie" }] },
      { code: "DAMAGE", card_ability_translation: [{ name: "Obrażenia" }] },
    ]);

    const abilities = await findCardAbilities({
      filters: { lang: "pl" },
      lang: "pl",
      sort: "name_asc",
    });

    expect(abilities).toEqual([
      { code: "DAMAGE", name: "Obrażenia" },
      { code: "BOOST", name: "Wzmocnienie" },
    ]);
  });

  it("returns an empty array when Prisma finds no abilities", async () => {
    mockCardAbilities([]);

    await expect(
      findCardAbilities({
        filters: { lang: "en" },
        lang: "en",
        sort: "code_asc",
      }),
    ).resolves.toEqual([]);
  });
});
