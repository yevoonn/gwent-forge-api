import type { Request, Response } from "express";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { MappedCardRange } from "./mapper.js";

let getCardRanges: typeof import("./controller.js").getCardRanges;
let findCardRangesMock: jest.MockedFunction<
  typeof import("./service.js").findCardRanges
>;

const ranges: MappedCardRange[] = [{ code: "MELEE", name: "Melee" }];

function createRequest(query: Request["query"]): Request {
  return { query } as unknown as Request;
}

function createResponse(): Response {
  return { json: jest.fn() } as unknown as Response;
}

beforeAll(async () => {
  jest.doMock("./service.js", () => ({
    findCardRanges: jest.fn(),
  }));

  const service = await import("./service.js");
  const controller = await import("./controller.js");

  findCardRangesMock = jest.mocked(service.findCardRanges);
  getCardRanges = controller.getCardRanges;
});

beforeEach(() => {
  findCardRangesMock.mockReset();
});

describe("getCardRanges", () => {
  it("uses default language and sort, and returns the service result as JSON", async () => {
    findCardRangesMock.mockResolvedValue(ranges);
    const response = createResponse();

    await getCardRanges(createRequest({}), response);

    expect(findCardRangesMock).toHaveBeenCalledWith({
      filters: {
        search: undefined,
        lang: "en",
        codes: undefined,
      },
      lang: "en",
      sort: "code_asc",
    });
    expect(response.json).toHaveBeenCalledWith(ranges);
  });

  it("passes search, language, sort, and parsed range codes to the service", async () => {
    findCardRangesMock.mockResolvedValue(ranges);
    const response = createResponse();

    await getCardRanges(
      createRequest({
        search: "Melee",
        lang: "pl",
        sort: "id_desc",
        code: ["MELEE", "RANGED"],
      }),
      response,
    );

    expect(findCardRangesMock).toHaveBeenCalledWith({
      filters: {
        search: "Melee",
        lang: "pl",
        codes: ["MELEE", "RANGED"],
      },
      lang: "pl",
      sort: "id_desc",
    });
    expect(response.json).toHaveBeenCalledWith(ranges);
  });

  it("propagates errors from the service", async () => {
    const error = new Error("Card range query failed");
    findCardRangesMock.mockRejectedValue(error);

    await expect(
      getCardRanges(createRequest({}), createResponse()),
    ).rejects.toBe(error);
  });
});
