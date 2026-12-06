import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { prisma } from "../../lib/prisma.js";
import { findCardRanges } from "./service.js";

let findManyMock: jest.SpiedFunction<typeof prisma.cardRange.findMany>;

interface CardRangeRecord {
  code: string;
  card_range_translation: { name: string }[];
}

function mockCardRanges(ranges: CardRangeRecord[]): void {
  findManyMock.mockResolvedValue(ranges as never);
}

beforeEach(() => {
  findManyMock = jest.spyOn(prisma.cardRange, "findMany");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("findCardRanges", () => {
  it("passes search, codes, ordering, and the requested language to Prisma", async () => {
    mockCardRanges([]);

    await findCardRanges({
      filters: {
        search: "Melee",
        lang: "pl",
        codes: ["MELEE"],
      },
      lang: "pl",
      sort: "id_desc",
    });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        card_range_translation: {
          some: {
            language: { code: "pl" },
            name: { contains: "Melee", mode: "insensitive" },
          },
        },
        code: { in: ["MELEE"] },
      },
      orderBy: { id: "desc" },
      select: {
        code: true,
        card_range_translation: {
          where: { language: { code: "pl" } },
          take: 1,
          select: { name: true },
        },
      },
    });
  });

  it("maps ranges and sorts results by translated name", async () => {
    mockCardRanges([
      { code: "RANGED", card_range_translation: [{ name: "Ranged" }] },
      { code: "MELEE", card_range_translation: [{ name: "Melee" }] },
    ]);

    const ranges = await findCardRanges({
      filters: { lang: "en" },
      lang: "en",
      sort: "name_asc",
    });

    expect(ranges).toEqual([
      { code: "MELEE", name: "Melee" },
      { code: "RANGED", name: "Ranged" },
    ]);
  });

  it("returns an empty array when Prisma finds no ranges", async () => {
    mockCardRanges([]);

    await expect(
      findCardRanges({
        filters: { lang: "en" },
        lang: "en",
        sort: "code_asc",
      }),
    ).resolves.toEqual([]);
  });
});
