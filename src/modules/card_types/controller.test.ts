import type { Request, Response } from "express";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { MappedCardType } from "./mapper.js";

let getCardTypes: typeof import("./controller.js").getCardTypes;
let findCardTypesMock: jest.MockedFunction<
  typeof import("./service.js").findCardTypes
>;

const types: MappedCardType[] = [{ code: "UNIT", name: "Unit" }];

function createRequest(query: Request["query"]): Request {
  return { query } as unknown as Request;
}

function createResponse(): Response {
  return { json: jest.fn() } as unknown as Response;
}

beforeAll(async () => {
  jest.doMock("./service.js", () => ({
    findCardTypes: jest.fn(),
  }));

  const service = await import("./service.js");
  const controller = await import("./controller.js");

  findCardTypesMock = jest.mocked(service.findCardTypes);
  getCardTypes = controller.getCardTypes;
});

beforeEach(() => {
  findCardTypesMock.mockReset();
});

describe("getCardTypes", () => {
  it("uses default language and sort, and returns the service result as JSON", async () => {
    findCardTypesMock.mockResolvedValue(types);
    const response = createResponse();

    await getCardTypes(createRequest({}), response);

    expect(findCardTypesMock).toHaveBeenCalledWith({
      filters: {
        search: undefined,
        lang: "en",
        codes: undefined,
      },
      lang: "en",
      sort: "code_asc",
    });
    expect(response.json).toHaveBeenCalledWith(types);
  });

  it("passes search, language, sort, and parsed type codes to the service", async () => {
    findCardTypesMock.mockResolvedValue(types);
    const response = createResponse();

    await getCardTypes(
      createRequest({
        search: "Unit",
        lang: "pl",
        sort: "id_desc",
        code: ["UNIT", "SPECIAL"],
      }),
      response,
    );

    expect(findCardTypesMock).toHaveBeenCalledWith({
      filters: {
        search: "Unit",
        lang: "pl",
        codes: ["UNIT", "SPECIAL"],
      },
      lang: "pl",
      sort: "id_desc",
    });
    expect(response.json).toHaveBeenCalledWith(types);
  });

  it("propagates errors from the service", async () => {
    const error = new Error("Card type query failed");
    findCardTypesMock.mockRejectedValue(error);

    await expect(
      getCardTypes(createRequest({}), createResponse()),
    ).rejects.toBe(error);
  });
});
