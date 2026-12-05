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

import type { MappedDeck } from "./mapper.js";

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

const decks: MappedDeck[] = [
  { code: "NORTHERN_REALMS", name: "Northern Realms" },
];

let app: typeof import("../../app.js").default;
let findDecksMock: jest.MockedFunction<typeof import("./service.js").findDecks>;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("./service.js", () => ({
    findDecks: jest.fn(),
  }));

  const service = await import("./service.js");
  const application = await import("../../app.js");

  findDecksMock = jest.mocked(service.findDecks);
  app = application.default;
});

beforeEach(() => {
  findDecksMock.mockReset();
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

describe("GET /api/decks", () => {
  it("returns decks and passes query parameters through the HTTP route", async () => {
    findDecksMock.mockResolvedValue(decks);

    const response = await request(app)
      .get("/api/decks")
      .query({
        search: "Northern",
        lang: "pl",
        sort: "id_desc",
        code: ["NORTHERN_REALMS", "NILFGAARD"],
      })
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual(decks);
    expect(findDecksMock).toHaveBeenCalledWith({
      filters: {
        search: "Northern",
        lang: "pl",
        codes: ["NORTHERN_REALMS", "NILFGAARD"],
      },
      lang: "pl",
      sort: "id_desc",
    });
  });

  it("returns the standard internal error response when the service rejects", async () => {
    findDecksMock.mockRejectedValue(new Error("Database details"));
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const response = await request(app).get("/api/decks").expect(500);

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
