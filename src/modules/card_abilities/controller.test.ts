import type { Request, Response } from "express";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { MappedCardAbility } from "./mapper.js";

let getCardAbilities: typeof import("./controller.js").getCardAbilities;
let findCardAbilitiesMock: jest.MockedFunction<
  typeof import("./service.js").findCardAbilities
>;

const abilities: MappedCardAbility[] = [
  { code: "DAMAGE", name: "Damage" },
];

function createRequest(query: Request["query"]): Request {
  return { query } as unknown as Request;
}

function createResponse(): Response {
  return { json: jest.fn() } as unknown as Response;
}

beforeAll(async () => {
  jest.doMock("./service.js", () => ({
    findCardAbilities: jest.fn(),
  }));

  const service = await import("./service.js");
  const controller = await import("./controller.js");

  findCardAbilitiesMock = jest.mocked(service.findCardAbilities);
  getCardAbilities = controller.getCardAbilities;
});

beforeEach(() => {
  findCardAbilitiesMock.mockReset();
});

describe("getCardAbilities", () => {
  it("uses default language and sort, and returns the service result as JSON", async () => {
    findCardAbilitiesMock.mockResolvedValue(abilities);
    const response = createResponse();

    await getCardAbilities(createRequest({}), response);

    expect(findCardAbilitiesMock).toHaveBeenCalledWith({
      filters: {
        search: undefined,
        lang: "en",
        codes: undefined,
        is_special: undefined,
      },
      lang: "en",
      sort: "code_asc",
    });
    expect(response.json).toHaveBeenCalledWith(abilities);
  });

  it.each([
    ["true", true],
    ["false", false],
    ["invalid", undefined],
    [undefined, undefined],
  ])("parses is_special=%s as %s", async (queryValue, expected) => {
    findCardAbilitiesMock.mockResolvedValue(abilities);

    await getCardAbilities(
      createRequest({
        search: "Damage",
        lang: "pl",
        sort: "id_desc",
        code: ["DAMAGE", "BOOST"],
        is_special: queryValue,
      }),
      createResponse(),
    );

    expect(findCardAbilitiesMock).toHaveBeenCalledWith({
      filters: {
        search: "Damage",
        lang: "pl",
        codes: ["DAMAGE", "BOOST"],
        is_special: expected,
      },
      lang: "pl",
      sort: "id_desc",
    });
  });

  it("propagates errors from the service", async () => {
    const error = new Error("Ability query failed");
    findCardAbilitiesMock.mockRejectedValue(error);

    await expect(
      getCardAbilities(createRequest({}), createResponse()),
    ).rejects.toBe(error);
  });
});
