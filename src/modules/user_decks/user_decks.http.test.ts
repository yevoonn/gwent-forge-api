import jwt from "jsonwebtoken";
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

import NotFoundError from "../../errors/NotFoundError.js";
import type {
  MappedUserDeckDetail,
  MappedUserDeckListItem,
} from "./mapper.js";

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

const userDeck: MappedUserDeckDetail = {
  id: 7,
  deck: { id: 2, code: "NORTHERN_REALMS" },
  name: "My deck",
  description: "Description",
  cardCodes: ["GERALT_1"],
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-02T10:00:00.000Z"),
};
const userDecks: MappedUserDeckListItem[] = [userDeck];

let app: typeof import("../../app.js").default;
let service: typeof import("./service.js");
let accessToken: string;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("./service.js", () => ({
    createUserDeck: jest.fn(),
    findUserDecks: jest.fn(),
    findUserDeckById: jest.fn(),
    updateUserDeck: jest.fn(),
    deleteUserDeck: jest.fn(),
  }));

  service = await import("./service.js");
  app = (await import("../../app.js")).default;
  accessToken = jwt.sign({ role: "USER" }, testEnv.JWT_ACCESS_SECRET, {
    subject: "12",
    expiresIn: "15m",
  });
});

beforeEach(() => {
  jest.mocked(service.createUserDeck).mockReset();
  jest.mocked(service.findUserDecks).mockReset();
  jest.mocked(service.findUserDeckById).mockReset();
  jest.mocked(service.updateUserDeck).mockReset();
  jest.mocked(service.deleteUserDeck).mockReset();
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

describe("/api/user-decks", () => {
  it("requires authentication", async () => {
    const response = await request(app).get("/api/user-decks").expect(401);

    expect(response.body.error.code).toBe("INVALID_ACCESS_TOKEN");
    expect(service.findUserDecks).not.toHaveBeenCalled();
  });

  it("lists the authenticated user's decks through the HTTP route", async () => {
    jest.mocked(service.findUserDecks).mockResolvedValue(userDecks);

    const response = await request(app)
      .get("/api/user-decks?lang=pl")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual(JSON.parse(JSON.stringify({ userDecks })));
    expect(service.findUserDecks).toHaveBeenCalledWith(12, "pl");
  });

  it("validates create payloads before calling the service", async () => {
    const response = await request(app)
      .post("/api/user-decks")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ deckId: -1, name: "", cardCodes: [] })
      .expect(400);

    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(service.createUserDeck).not.toHaveBeenCalled();
  });

  it("creates a user deck and returns 201", async () => {
    jest.mocked(service.createUserDeck).mockResolvedValue(userDeck);

    const response = await request(app)
      .post("/api/user-decks")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ deckId: 2, name: "My deck", cardCodes: ["GERALT_1"] })
      .expect(201);

    expect(response.body).toEqual(JSON.parse(JSON.stringify({ userDeck })));
    expect(service.createUserDeck).toHaveBeenCalledWith(12, {
      deckId: 2,
      name: "My deck",
      cardCodes: ["GERALT_1"],
    });
  });

  it("returns a validation error for an invalid deck id", async () => {
    const response = await request(app)
      .get("/api/user-decks/invalid")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(400);

    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "id",
          code: "INVALID_USER_DECK_ID",
        }),
      ]),
    );
    expect(service.findUserDeckById).not.toHaveBeenCalled();
  });

  it("returns 404 when the service reports that the deck is not found", async () => {
    jest
      .mocked(service.findUserDeckById)
      .mockRejectedValue(
        new NotFoundError("USER_DECK_NOT_FOUND", "User deck not found"),
      );

    const response = await request(app)
      .get("/api/user-decks/7")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(404);

    expect(response.body.error.code).toBe("USER_DECK_NOT_FOUND");
  });
});
