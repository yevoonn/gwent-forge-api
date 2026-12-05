import type { Request, Response } from "express";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { MappedDeck } from "./mapper.js";

let getDecks: typeof import("./controller.js").getDecks;
let findDecksMock: jest.MockedFunction<typeof import("./service.js").findDecks>;

const decks: MappedDeck[] = [
  { code: "NORTHERN_REALMS", name: "Northern Realms" },
];

function createRequest(query: Request["query"]): Request {
  return { query } as unknown as Request;
}

function createResponse(): Response {
  return { json: jest.fn() } as unknown as Response;
}

beforeAll(async () => {
  jest.doMock("./service.js", () => ({
    findDecks: jest.fn(),
  }));

  const service = await import("./service.js");
  const controller = await import("./controller.js");

  findDecksMock = jest.mocked(service.findDecks);
  getDecks = controller.getDecks;
});

beforeEach(() => {
  findDecksMock.mockReset();
});

describe("getDecks", () => {
  it("uses default language and sort, and returns the service result as JSON", async () => {
    findDecksMock.mockResolvedValue(decks);
    const response = createResponse();

    await getDecks(createRequest({}), response);

    expect(findDecksMock).toHaveBeenCalledWith({
      filters: {
        search: undefined,
        lang: "en",
        codes: undefined,
      },
      lang: "en",
      sort: "code_asc",
    });
    expect(response.json).toHaveBeenCalledWith(decks);
  });

  it("passes search, language, sort, and parsed deck codes to the service", async () => {
    findDecksMock.mockResolvedValue(decks);
    const response = createResponse();

    await getDecks(
      createRequest({
        search: "Northern",
        lang: "pl",
        sort: "id_desc",
        code: "NORTHERN_REALMS, NILFGAARD",
      }),
      response,
    );

    expect(findDecksMock).toHaveBeenCalledWith({
      filters: {
        search: "Northern",
        lang: "pl",
        codes: ["NORTHERN_REALMS", "NILFGAARD"],
      },
      lang: "pl",
      sort: "id_desc",
    });
    expect(response.json).toHaveBeenCalledWith(decks);
  });

  it("propagates errors from the service", async () => {
    const error = new Error("Deck query failed");
    findDecksMock.mockRejectedValue(error);

    await expect(
      getDecks(createRequest({}), createResponse()),
    ).rejects.toBe(error);
  });
});
