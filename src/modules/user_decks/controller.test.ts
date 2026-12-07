import type { Response } from "express";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { AuthenticatedRequest } from "../../types/express.js";
import type {
  MappedUserDeckDetail,
  MappedUserDeckListItem,
} from "./mapper.js";

let controller: typeof import("./controller.js");
let service: typeof import("./service.js");

const userDeck: MappedUserDeckDetail = {
  id: 7,
  deck: { id: 2, code: "NORTHERN_REALMS" },
  name: "My deck",
  description: "Description",
  cardCodes: ["GERALT_1"],
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-02T10:00:00.000Z"),
};
const userDeckList: MappedUserDeckListItem[] = [userDeck];

function createRequest(
  options: {
    userId?: number;
    params?: AuthenticatedRequest["params"];
    query?: AuthenticatedRequest["query"];
    body?: AuthenticatedRequest["body"];
  } = {},
): AuthenticatedRequest {
  return {
    user: { id: options.userId ?? 12, role: "USER" },
    params: options.params ?? {},
    query: options.query ?? {},
    body: options.body ?? {},
  } as AuthenticatedRequest;
}

function createResponse(): Response {
  const response = {
    status: jest.fn(),
    json: jest.fn(),
    send: jest.fn(),
  };
  response.status.mockReturnValue(response);
  return response as unknown as Response;
}

beforeAll(async () => {
  jest.doMock("./service.js", () => ({
    createUserDeck: jest.fn(),
    findUserDecks: jest.fn(),
    findUserDeckById: jest.fn(),
    updateUserDeck: jest.fn(),
    deleteUserDeck: jest.fn(),
  }));

  service = await import("./service.js");
  controller = await import("./controller.js");
});

beforeEach(() => {
  jest.mocked(service.createUserDeck).mockReset();
  jest.mocked(service.findUserDecks).mockReset();
  jest.mocked(service.findUserDeckById).mockReset();
  jest.mocked(service.updateUserDeck).mockReset();
  jest.mocked(service.deleteUserDeck).mockReset();
});

describe("user deck controller", () => {
  it("creates a user deck and responds with status 201", async () => {
    jest.mocked(service.createUserDeck).mockResolvedValue(userDeck);
    const response = createResponse();
    const body = {
      deckId: 2,
      name: "My deck",
      cardCodes: ["GERALT_1"],
    };

    await controller.createUserDeck(
      createRequest({ userId: 12, body }),
      response,
    );

    expect(service.createUserDeck).toHaveBeenCalledWith(12, body);
    expect(response.status).toHaveBeenCalledWith(201);
    expect(response.json).toHaveBeenCalledWith({ userDeck });
  });

  it("lists the authenticated user's decks in the requested language", async () => {
    jest.mocked(service.findUserDecks).mockResolvedValue(userDeckList);
    const response = createResponse();

    await controller.getUserDecks(
      createRequest({ userId: 12, query: { lang: "pl" } }),
      response,
    );

    expect(service.findUserDecks).toHaveBeenCalledWith(12, "pl");
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ userDecks: userDeckList });
  });

  it("uses the default language when listing user decks", async () => {
    jest.mocked(service.findUserDecks).mockResolvedValue([]);

    await controller.getUserDecks(createRequest(), createResponse());

    expect(service.findUserDecks).toHaveBeenCalledWith(12, "en");
  });

  it("parses the id and language when returning a deck detail", async () => {
    jest.mocked(service.findUserDeckById).mockResolvedValue(userDeck);
    const response = createResponse();

    await controller.getUserDeckById(
      createRequest({ params: { id: "7" }, query: { lang: "pl" } }),
      response,
    );

    expect(service.findUserDeckById).toHaveBeenCalledWith(7, 12, "pl");
    expect(response.json).toHaveBeenCalledWith({ userDeck });
  });

  it("rejects a malformed user deck id before calling the service", async () => {
    await expect(
      controller.getUserDeckById(
        createRequest({ params: { id: "0" } }),
        createResponse(),
      ),
    ).rejects.toMatchObject({
      details: [
        expect.objectContaining({
          field: "id",
          code: "INVALID_USER_DECK_ID",
        }),
      ],
    });

    expect(service.findUserDeckById).not.toHaveBeenCalled();
  });

  it("updates and deletes the requested user deck", async () => {
    jest.mocked(service.updateUserDeck).mockResolvedValue(userDeck);
    const updateResponse = createResponse();

    await controller.updateUserDeck(
      createRequest({
        params: { id: "7" },
        body: { lang: "pl", name: "New name" },
      }),
      updateResponse,
    );

    expect(service.updateUserDeck).toHaveBeenCalledWith(7, 12, {
      lang: "pl",
      name: "New name",
    });
    expect(updateResponse.status).toHaveBeenCalledWith(200);
    expect(updateResponse.json).toHaveBeenCalledWith({ userDeck });

    const deleteResponse = createResponse();
    await controller.deleteUserDeck(
      createRequest({ params: { id: "7" } }),
      deleteResponse,
    );

    expect(service.deleteUserDeck).toHaveBeenCalledWith(7, 12);
    expect(deleteResponse.status).toHaveBeenCalledWith(204);
    expect(deleteResponse.send).toHaveBeenCalled();
  });
});
