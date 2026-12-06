import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { prisma } from "../../lib/prisma.js";
import { findCardTypes } from "./service.js";

let findManyMock: jest.SpiedFunction<typeof prisma.cardType.findMany>;

interface CardTypeRecord {
  code: string;
  card_type_translation: { name: string }[];
}

function mockCardTypes(types: CardTypeRecord[]): void {
  findManyMock.mockResolvedValue(types as never);
}

beforeEach(() => {
  findManyMock = jest.spyOn(prisma.cardType, "findMany");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("findCardTypes", () => {
  it("passes search, codes, ordering, and the requested language to Prisma", async () => {
    mockCardTypes([]);

    await findCardTypes({
      filters: {
        search: "Unit",
        lang: "pl",
        codes: ["UNIT"],
      },
      lang: "pl",
      sort: "id_desc",
    });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        card_type_translation: {
          some: {
            language: { code: "pl" },
            name: { contains: "Unit", mode: "insensitive" },
          },
        },
        code: { in: ["UNIT"] },
      },
      orderBy: { id: "desc" },
      select: {
        code: true,
        card_type_translation: {
          where: { language: { code: "pl" } },
          take: 1,
          select: { name: true },
        },
      },
    });
  });

  it("maps types and sorts results by translated name", async () => {
    mockCardTypes([
      { code: "UNIT", card_type_translation: [{ name: "Unit" }] },
      { code: "ARTIFACT", card_type_translation: [{ name: "Artifact" }] },
    ]);

    const types = await findCardTypes({
      filters: { lang: "en" },
      lang: "en",
      sort: "name_asc",
    });

    expect(types).toEqual([
      { code: "ARTIFACT", name: "Artifact" },
      { code: "UNIT", name: "Unit" },
    ]);
  });

  it("returns an empty array when Prisma finds no types", async () => {
    mockCardTypes([]);

    await expect(
      findCardTypes({
        filters: { lang: "en" },
        lang: "en",
        sort: "code_asc",
      }),
    ).resolves.toEqual([]);
  });
});
