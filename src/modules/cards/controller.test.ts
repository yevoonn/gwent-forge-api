import type { Request, Response } from "express";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { MappedCard } from "./mapper.js";

let getCards: typeof import("./controller.js").getCards;
let findCardsMock: jest.MockedFunction<typeof import("./service.js").findCards>;

const cards: MappedCard[] = [
  {
    code: "GERALT_1",
    power: 10,
    image_url: null,
    name: "Geralt of Rivia",
    type: { code: "UNIT", name: "Unit" },
    range: { code: "MELEE", name: "Melee" },
    abilities: [],
    deck: { id: 1, code: "NORTHERN_REALMS", name: "Northern Realms" },
  },
];

function createRequest(query: Request["query"]): Request {
  return { query } as unknown as Request;
}

function createResponse(): Response {
  return { json: jest.fn() } as unknown as Response;
}

beforeAll(async () => {
  jest.doMock("./service.js", () => ({
    findCards: jest.fn(),
  }));

  const service = await import("./service.js");
  const controller = await import("./controller.js");

  findCardsMock = jest.mocked(service.findCards);
  getCards = controller.getCards;
});

beforeEach(() => {
  findCardsMock.mockReset();
});

describe("getCards", () => {
  it("uses default language and sort, and returns the service result as JSON", async () => {
    findCardsMock.mockResolvedValue(cards);
    const response = createResponse();

    await getCards(createRequest({}), response);

    expect(findCardsMock).toHaveBeenCalledWith({
      filters: {
        deck: undefined,
        type: undefined,
        range: undefined,
        abilities: undefined,
        search: undefined,
        lang: "en",
        is_deck_card: true,
        codes: undefined,
      },
      lang: "en",
      sort: "name_asc",
    });
    expect(response.json).toHaveBeenCalledWith(cards);
  });

  it("normalizes filters and parses repeated or comma-separated values", async () => {
    findCardsMock.mockResolvedValue(cards);
    const response = createResponse();

    await getCards(
      createRequest({
        deck: "northern_realms",
        type: "unit",
        range: "melee",
        ability: ["damage", "boost"],
        search: "Geralt",
        lang: "pl",
        is_deck_card: "false",
        code: "GERALT_1, GERALT_2",
        sort: "power_desc",
      }),
      response,
    );

    expect(findCardsMock).toHaveBeenCalledWith({
      filters: {
        deck: "NORTHERN_REALMS",
        type: "UNIT",
        range: "MELEE",
        abilities: ["damage", "boost"],
        search: "Geralt",
        lang: "pl",
        is_deck_card: false,
        codes: ["GERALT_1", "GERALT_2"],
      },
      lang: "pl",
      sort: "power_desc",
    });
    expect(response.json).toHaveBeenCalledWith(cards);
  });

  it("propagates errors from the service", async () => {
    const error = new Error("Card query failed");
    findCardsMock.mockRejectedValue(error);

    await expect(
      getCards(createRequest({}), createResponse()),
    ).rejects.toBe(error);
  });
});
