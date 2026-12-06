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

import type { MappedCardAbility } from "./mapper.js";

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

const abilities: MappedCardAbility[] = [
  { code: "DAMAGE", name: "Damage" },
];

let app: typeof import("../../app.js").default;
let findCardAbilitiesMock: jest.MockedFunction<
  typeof import("./service.js").findCardAbilities
>;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("./service.js", () => ({
    findCardAbilities: jest.fn(),
  }));

  const service = await import("./service.js");
  const application = await import("../../app.js");

  findCardAbilitiesMock = jest.mocked(service.findCardAbilities);
  app = application.default;
});

beforeEach(() => {
  findCardAbilitiesMock.mockReset();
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

describe("GET /api/card-abilities", () => {
  it("returns abilities and passes query parameters through the HTTP route", async () => {
    findCardAbilitiesMock.mockResolvedValue(abilities);

    const response = await request(app)
      .get("/api/card-abilities")
      .query({
        search: "Damage",
        lang: "pl",
        sort: "id_desc",
        code: ["DAMAGE", "BOOST"],
        is_special: "false",
      })
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual(abilities);
    expect(findCardAbilitiesMock).toHaveBeenCalledWith({
      filters: {
        search: "Damage",
        lang: "pl",
        codes: ["DAMAGE", "BOOST"],
        is_special: false,
      },
      lang: "pl",
      sort: "id_desc",
    });
  });

  it("returns the standard internal error response when the service rejects", async () => {
    findCardAbilitiesMock.mockRejectedValue(new Error("Database details"));
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const response = await request(app)
        .get("/api/card-abilities")
        .expect(500);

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
