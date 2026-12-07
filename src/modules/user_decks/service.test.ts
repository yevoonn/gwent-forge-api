import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { prisma } from "../../lib/prisma.js";
import NotFoundError from "../../errors/NotFoundError.js";
import ValidationError from "../../errors/ValidationError.js";
import {
  createUserDeck,
  deleteUserDeck,
  findUserDeckById,
  findUserDecks,
  updateUserDeck,
} from "./service.js";

const createdAt = new Date("2026-01-01T10:00:00.000Z");
const updatedAt = new Date("2026-01-02T10:00:00.000Z");

const userDeckDetail = {
  id: 7,
  deck: { id: 2, code: "NORTHERN_REALMS" },
  createdAt,
  updatedAt,
  user_deck_translation: [{ name: "My deck", description: "Description" }],
  user_deck_card: [{ card: { code: "GERALT_1" } }],
};

const ownedUserDeck = {
  id: 7,
  userId: 12,
  deckId: 2,
  createdAt,
  updatedAt,
};

let deckFindUniqueMock: jest.SpiedFunction<typeof prisma.deck.findUnique>;
let cardFindManyMock: jest.SpiedFunction<typeof prisma.card.findMany>;
let languageFindUniqueMock: jest.SpiedFunction<typeof prisma.language.findUnique>;
let languageFindManyMock: jest.SpiedFunction<typeof prisma.language.findMany>;
let userDeckCreateMock: jest.SpiedFunction<typeof prisma.userDeck.create>;
let userDeckFindManyMock: jest.SpiedFunction<typeof prisma.userDeck.findMany>;
let userDeckFindUniqueMock: jest.SpiedFunction<typeof prisma.userDeck.findUnique>;
let userDeckFindUniqueOrThrowMock: jest.SpiedFunction<
  typeof prisma.userDeck.findUniqueOrThrow
>;
let userDeckDeleteMock: jest.SpiedFunction<typeof prisma.userDeck.delete>;
let transactionMock: jest.SpiedFunction<typeof prisma.$transaction>;

beforeEach(() => {
  deckFindUniqueMock = jest.spyOn(prisma.deck, "findUnique");
  cardFindManyMock = jest.spyOn(prisma.card, "findMany");
  languageFindUniqueMock = jest.spyOn(prisma.language, "findUnique");
  languageFindManyMock = jest.spyOn(prisma.language, "findMany");
  userDeckCreateMock = jest.spyOn(prisma.userDeck, "create");
  userDeckFindManyMock = jest.spyOn(prisma.userDeck, "findMany");
  userDeckFindUniqueMock = jest.spyOn(prisma.userDeck, "findUnique");
  userDeckFindUniqueOrThrowMock = jest.spyOn(
    prisma.userDeck,
    "findUniqueOrThrow",
  );
  userDeckDeleteMock = jest.spyOn(prisma.userDeck, "delete");
  transactionMock = jest.spyOn(prisma, "$transaction");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("createUserDeck", () => {
  it("validates the deck and cards, creates translations and returns mapped detail", async () => {
    deckFindUniqueMock.mockResolvedValue({ id: 2 } as never);
    cardFindManyMock.mockResolvedValue([
      { id: 101, code: "GERALT_1" },
      { id: 102, code: "TRISS_1" },
    ] as never);
    languageFindManyMock.mockResolvedValue([{ id: 1 }, { id: 2 }] as never);
    userDeckCreateMock.mockResolvedValue(userDeckDetail as never);

    await expect(
      createUserDeck(12, {
        deckId: 2,
        name: "My deck",
        description: "Description",
        cardCodes: ["GERALT_1", "TRISS_1"],
      }),
    ).resolves.toEqual({
      id: 7,
      deck: { id: 2, code: "NORTHERN_REALMS" },
      name: "My deck",
      description: "Description",
      cardCodes: ["GERALT_1"],
      createdAt,
      updatedAt,
    });

    expect(deckFindUniqueMock).toHaveBeenCalledWith({
      where: { id: 2 },
      select: { id: true },
    });
    expect(cardFindManyMock).toHaveBeenCalledWith({
      where: { deck_id: 2, code: { in: ["GERALT_1", "TRISS_1"] } },
      select: { id: true, code: true },
    });
    expect(userDeckCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 12,
          deckId: 2,
          user_deck_translation: {
            create: [
              { languageId: 1, name: "My deck", description: "Description" },
              { languageId: 2, name: "My deck", description: "Description" },
            ],
          },
          user_deck_card: {
            create: [{ cardId: 101 }, { cardId: 102 }],
          },
        }),
      }),
    );
  });

  it("rejects a game deck that does not exist", async () => {
    deckFindUniqueMock.mockResolvedValue(null);

    await expect(
      createUserDeck(12, {
        deckId: 99,
        name: "My deck",
        cardCodes: ["GERALT_1"],
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      details: [
        expect.objectContaining({ field: "deckId", code: "DECK_NOT_FOUND" }),
      ],
    });

    expect(cardFindManyMock).not.toHaveBeenCalled();
  });

  it("rejects card codes that are not in the selected deck pool", async () => {
    deckFindUniqueMock.mockResolvedValue({ id: 2 } as never);
    cardFindManyMock.mockResolvedValue([{ id: 101, code: "GERALT_1" }] as never);

    await expect(
      createUserDeck(12, {
        deckId: 2,
        name: "My deck",
        cardCodes: ["GERALT_1", "UNKNOWN"],
      }),
    ).rejects.toMatchObject({
      details: [
        expect.objectContaining({
          field: "cardCodes",
          code: "CARD_NOT_IN_DECK_POOL",
        }),
      ],
    });

    expect(userDeckCreateMock).not.toHaveBeenCalled();
  });
});

describe("findUserDecks", () => {
  it("queries only the requested user's decks and language", async () => {
    userDeckFindManyMock.mockResolvedValue([
      {
        id: 7,
        deck: { id: 2, code: "NORTHERN_REALMS" },
        createdAt,
        updatedAt,
        user_deck_translation: [{ name: "My deck", description: "Description" }],
      },
    ] as never);

    await expect(findUserDecks(12, "pl")).resolves.toEqual([
      {
        id: 7,
        deck: { id: 2, code: "NORTHERN_REALMS" },
        name: "My deck",
        description: "Description",
        createdAt,
        updatedAt,
      },
    ]);

    expect(userDeckFindManyMock).toHaveBeenCalledWith({
      where: { userId: 12 },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        deck: { select: { id: true, code: true } },
        createdAt: true,
        updatedAt: true,
        user_deck_translation: {
          where: { language: { code: "pl" } },
          take: 1,
          select: { name: true, description: true },
        },
      },
    });
  });
});

describe("findUserDeckById", () => {
  it("returns the translated detail for an owned deck", async () => {
    languageFindUniqueMock.mockResolvedValue({ id: 1 } as never);
    userDeckFindUniqueMock.mockResolvedValue(ownedUserDeck as never);
    userDeckFindUniqueOrThrowMock.mockResolvedValue(userDeckDetail as never);

    await expect(findUserDeckById(7, 12, "pl")).resolves.toMatchObject({
      id: 7,
      name: "My deck",
      cardCodes: ["GERALT_1"],
    });

    expect(userDeckFindUniqueOrThrowMock).toHaveBeenCalledWith({
      where: { id: 7 },
      select: {
        id: true,
        deck: { select: { id: true, code: true } },
        createdAt: true,
        updatedAt: true,
        user_deck_translation: {
          where: { language: { code: "pl" } },
          take: 1,
          select: { name: true, description: true },
        },
        user_deck_card: {
          select: { card: { select: { code: true } } },
        },
      },
    });
  });

  it("rejects unknown languages and hides decks owned by another user", async () => {
    languageFindUniqueMock.mockResolvedValue(null);

    await expect(findUserDeckById(7, 12, "xx")).rejects.toMatchObject({
      details: [
        expect.objectContaining({ field: "lang", code: "LANGUAGE_NOT_FOUND" }),
      ],
    });

    languageFindUniqueMock.mockResolvedValue({ id: 1 } as never);
    userDeckFindUniqueMock.mockResolvedValue({
      ...ownedUserDeck,
      userId: 42,
    } as never);

    await expect(findUserDeckById(7, 12, "en")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(userDeckFindUniqueOrThrowMock).not.toHaveBeenCalled();
  });
});

describe("updateUserDeck", () => {
  it("replaces cards and updates the requested translation in one transaction", async () => {
    languageFindUniqueMock.mockResolvedValue({ id: 1 } as never);
    userDeckFindUniqueMock.mockResolvedValue(ownedUserDeck as never);
    cardFindManyMock.mockResolvedValue([{ id: 103, code: "YENNEFER_1" }] as never);

    const tx = {
      userDeckTranslation: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 } as never),
      },
      userDeckCard: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 } as never),
        createMany: jest.fn().mockResolvedValue({ count: 1 } as never),
      },
    };

    transactionMock.mockImplementation(async (operation) => {
      const callback = operation as unknown as (
        transaction: typeof prisma,
      ) => Promise<unknown>;
      return callback(tx as never) as never;
    });

    userDeckFindUniqueOrThrowMock.mockResolvedValue(userDeckDetail as never);

    await updateUserDeck(7, 12, {
      lang: "pl",
      name: "Updated deck",
      cardCodes: ["YENNEFER_1"],
    });

    expect(tx.userDeckTranslation.updateMany).toHaveBeenCalledWith({
      where: { userDeckId: 7, language: { code: "pl" } },
      data: { name: "Updated deck" },
    });
    expect(tx.userDeckCard.deleteMany).toHaveBeenCalledWith({
      where: { userDeckId: 7 },
    });
    expect(tx.userDeckCard.createMany).toHaveBeenCalledWith({
      data: [{ userDeckId: 7, cardId: 103 }],
    });
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });
});

describe("deleteUserDeck", () => {
  it("deletes an owned user deck", async () => {
    userDeckFindUniqueMock.mockResolvedValue(ownedUserDeck as never);
    userDeckDeleteMock.mockResolvedValue(userDeckDetail as never);

    await expect(deleteUserDeck(7, 12)).resolves.toBeUndefined();
    expect(userDeckDeleteMock).toHaveBeenCalledWith({ where: { id: 7 } });
  });

  it("does not delete a deck that is missing or belongs to someone else", async () => {
    userDeckFindUniqueMock.mockResolvedValue(null);

    await expect(deleteUserDeck(7, 12)).rejects.toBeInstanceOf(NotFoundError);
    expect(userDeckDeleteMock).not.toHaveBeenCalled();
  });
});
