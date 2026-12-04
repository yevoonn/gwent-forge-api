import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { MappedCard } from "./mapper.js";

const testEnv = {
  JWT_ACCESS_SECRET: "test-access-secret",
  JWT_ACCESS_EXPIRES_IN: "15m",
  JWT_REFRESH_SECRET: "test-refresh-secret",
  JWT_REFRESH_EXPIRES_IN: "7d",
  FRONTEND_URL: "http://localhost:3000",
  EMAIL_VERIFICATION_TOKEN_EXPIRES_IN: "1d",
  PASSWORD_RESET_TOKEN_EXPIRES_IN: "1h",
  RESEND_API_KEY: "test-resend-api-key",
  GOOGLE_CLIENT_ID: "test-google-client-id",
  GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  GOOGLE_CALLBACK_URL: "http://localhost:3000/auth/callback",
  GOOGLE_OAUTH_STATE_MAX_AGE: "300",
};

const previousEnv = Object.fromEntries(
  Object.keys(testEnv).map((key) => [key, process.env[key]]),
);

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

let app: typeof import("../../app.js").default;
let findCardsMock: jest.MockedFunction<typeof import("./service.js").findCards>;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("./service.js", () => ({
    findCards: jest.fn(),
  }));

  const service = await import("./service.js");
  const application = await import("../../app.js");

  findCardsMock = jest.mocked(service.findCards);
  app = application.default;
});

beforeEach(() => {
  findCardsMock.mockReset();
});

afterAll(() => {
  for (const [key, value] of Object.entries(previousEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("GET /api/cards", () => {
  it("returns cards and passes query parameters through the HTTP route", async () => {
    findCardsMock.mockResolvedValue(cards);

    const response = await request(app)
      .get("/api/cards")
      .query({
        deck: "northern_realms",
        type: "unit",
        lang: "pl",
        ability: ["damage", "boost"],
        code: "GERALT_1,GERALT_2",
      })
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual(cards);
    expect(findCardsMock).toHaveBeenCalledWith({
      filters: {
        deck: "NORTHERN_REALMS",
        type: "UNIT",
        range: undefined,
        abilities: ["damage", "boost"],
        search: undefined,
        lang: "pl",
        is_deck_card: true,
        codes: ["GERALT_1", "GERALT_2"],
      },
      lang: "pl",
      sort: "name_asc",
    });
  });

  it("returns the standard internal error response when the service rejects", async () => {
    findCardsMock.mockRejectedValue(new Error("Database details"));
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const response = await request(app).get("/api/cards").expect(500);

      expect(response.body).toEqual({
        error: {
          code: "INTERNAL_ERROR",
          message: "Something went wrong",
          details: null,
        },
      });
    } finally {
      consoleError.mockRestore();
    }
  });
});
